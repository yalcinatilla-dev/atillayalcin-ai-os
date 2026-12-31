/**
 * ATILLAYALCIN_AI_OS v410.0.0 — Policy-Driven Dynamic Model, TCO & Local TTC Router
 * Zero runtime dependencies. Loads routing rules dynamically from policies/routing_matrix.yaml,
 * combines KVKK/PII + secret detection (lib/kvkk-masker.mjs), domain trust scores
 * (policies/trust_decay.json), and Tier-1.5 Local Test-Time Compute (TTC) with RTX 5070 Ti
 * VRAM-aware serial-swap scheduling.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { maskText } from './kvkk-masker.mjs';
import { foldAsciiTr } from './knowledge-pool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const DEFAULT_TRUST_PATH = path.join(PKG_ROOT, 'policies', 'trust_decay.json');
const DEFAULT_ROUTING_PATH = path.join(PKG_ROOT, 'policies', 'routing_matrix.yaml');

const routingCache = new Map();

const DEFAULT_TTC_PROFILES = {
  low: {
    think: false,
    rollouts: 1,
    listwiseMerge: false,
    vramSchedule: 'resident',
    ollamaKeepAlive: '10m',
  },
  medium: {
    think: true,
    rollouts: 1,
    listwiseMerge: false,
    vramSchedule: 'serial-swap',
    ollamaKeepAlive: '2m',
  },
  high: {
    think: true,
    rollouts: 3,
    listwiseMerge: true,
    vramSchedule: 'serial-swap-unload',
    ollamaKeepAlive: '0s',
  },
};

function stripInlineComment(value) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(value[i - 1]))) {
      return value.slice(0, i).trim();
    }
  }
  return value.trim();
}

function parseYamlScalar(raw) {
  const val = stripInlineComment(String(raw ?? '').trim());
  if (!val) return '';
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1);
  }
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (val === 'null' || val === '~') return null;
  if (/^-?\d+(?:\.\d+)?$/.test(val)) return Number(val);
  return val;
}

/**
 * Minimal zero-dependency YAML parser for ATILLAYALCIN_AI_OS routing_matrix.yaml.
 * Supports nested objects (2-space indented), string/number/boolean scalars, and string lists.
 */
export function parseRoutingMatrixYaml(rawText) {
  const lines = String(rawText || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const root = {};
  const stack = [{ indent: -1, container: root }];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = line.length - line.trimStart().length;
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1].container;

    if (trimmed.startsWith('- ')) {
      const itemVal = parseYamlScalar(trimmed.slice(2));
      if (!Array.isArray(parent)) {
        throw new Error(`Invalid YAML list item at line ${i + 1}: "${trimmed}"`);
      }
      parent.push(itemVal);
      continue;
    }

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) {
      throw new Error(`Invalid YAML key/value at line ${i + 1}: "${trimmed}"`);
    }

    const key = trimmed.slice(0, colonIdx).trim();
    const rest = stripInlineComment(trimmed.slice(colonIdx + 1));

    if (rest === '') {
      let nextContainer = {};
      for (let j = i + 1; j < lines.length; j++) {
        const nextTrim = lines[j].trim();
        if (!nextTrim || nextTrim.startsWith('#')) continue;
        const nextIndent = lines[j].length - lines[j].trimStart().length;
        if (nextIndent > indent && nextTrim.startsWith('- ')) {
          nextContainer = [];
        }
        break;
      }
      parent[key] = nextContainer;
      stack.push({ indent, container: nextContainer });
    } else {
      parent[key] = parseYamlScalar(rest);
    }
  }

  return root;
}

function normalizeKeywordList(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const folded = foldAsciiTr(String(raw || '')).trim();
    if (folded && !seen.has(folded)) {
      seen.add(folded);
      out.push(folded);
    }
  }
  return out;
}

const DEFAULT_VRAM_PROFILES = {
  '12gb': {
    className: '12gb',
    vramGb: 12,
    label: '12 GB VRAM Class (RTX 5070 Ti Laptop / RTX 4070)',
    numCtx: 16384,
    outputLimit: 8192,
    primaryModel: 'ollama/qwen3.5:9b',
    tier15Model: 'ollama/qwen3.5:9b',
    criticModel: 'ollama/gemma4:12b',
    vramSchedule: 'serial-swap-unload',
    ollamaKeepAlive: '0s',
  },
  '16gb': {
    className: '16gb',
    vramGb: 16,
    label: '16 GB VRAM Class (RTX 4080 / 5070 Ti Desktop)',
    numCtx: 32768,
    outputLimit: 16384,
    primaryModel: 'ollama/qwen3.5:9b',
    tier15Model: 'ollama/nemotron-cascade:14b',
    criticModel: 'ollama/gemma4:12b',
    vramSchedule: 'serial-swap',
    ollamaKeepAlive: '2m',
  },
  '24gb': {
    className: '24gb',
    vramGb: 24,
    label: '24 GB VRAM Class (RTX 3090 / 4090)',
    numCtx: 32768,
    outputLimit: 16384,
    primaryModel: 'ollama/qwen3.5:14b',
    tier15Model: 'ollama/nemotron-cascade:14b',
    criticModel: 'ollama/gemma4:12b',
    vramSchedule: 'resident',
    ollamaKeepAlive: '10m',
  },
  '32gb': {
    className: '32gb',
    vramGb: 32,
    label: '32 GB+ VRAM Class (RTX 5090 / Workstation)',
    numCtx: 65536,
    outputLimit: 16384,
    primaryModel: 'ollama/qwen3.5:27b',
    tier15Model: 'ollama/nemotron-cascade:14b',
    criticModel: 'ollama/gemma4:27b',
    vramSchedule: 'resident',
    ollamaKeepAlive: '15m',
  },
};

function normalizeVramProfile(classKey, raw, fallback) {
  const fb = fallback || DEFAULT_VRAM_PROFILES['16gb'];
  if (!raw || typeof raw !== 'object') return { ...fb, className: classKey };
  return {
    className: classKey,
    vramGb: Number(raw.vram_gb ?? fb.vramGb),
    label: String(raw.label || fb.label),
    numCtx: Number(raw.num_ctx ?? fb.numCtx),
    outputLimit: Number(raw.output_limit ?? fb.outputLimit),
    primaryModel: String(raw.primary_model || fb.primaryModel),
    tier15Model: String(raw.tier_1_5_model || fb.tier15Model),
    criticModel: String(raw.critic_model || fb.criticModel),
    vramSchedule: String(raw.vram_schedule || fb.vramSchedule),
    ollamaKeepAlive: String(raw.ollama_keep_alive || fb.ollamaKeepAlive),
  };
}

export function resolveVramProfile(policy, requestedVramGb = null) {
  const profiles = (policy && policy.vramProfiles) || DEFAULT_VRAM_PROFILES;
  const rawInput = requestedVramGb !== null && requestedVramGb !== undefined && requestedVramGb !== ''
    ? requestedVramGb
    : (process.env.AIOS_VRAM_GB || (policy && policy.localVramGb) || 16);
  const numeric = Number.parseInt(String(rawInput).replace(/gb$/i, '').trim(), 10);
  const gb = Number.isFinite(numeric) && numeric > 0 ? numeric : 16;

  let key = '16gb';
  if (gb <= 12) key = '12gb';
  else if (gb <= 16) key = '16gb';
  else if (gb <= 24) key = '24gb';
  else key = '32gb';

  return { ...(profiles[key] || DEFAULT_VRAM_PROFILES[key]), requestedVramGb: gb };
}

function normalizeTtcProfile(raw, fallback) {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    think: Boolean(raw.think ?? fallback.think),
    rollouts: Number(raw.rollouts ?? fallback.rollouts),
    listwiseMerge: Boolean(raw.listwise_merge ?? fallback.listwiseMerge),
    vramSchedule: String(raw.vram_schedule || fallback.vramSchedule),
    ollamaKeepAlive: String(raw.ollama_keep_alive || fallback.ollamaKeepAlive),
  };
}

export function loadRoutingMatrix(routingPath = DEFAULT_ROUTING_PATH) {
  const resolved = path.resolve(routingPath || DEFAULT_ROUTING_PATH);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Routing policy file not found: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  const cached = routingCache.get(resolved);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return cached.policy;
  }

  const raw = fs.readFileSync(resolved, 'utf8');
  const parsed = resolved.endsWith('.json') ? JSON.parse(raw) : parseRoutingMatrixYaml(raw);
  const tiers = parsed.tiers || {};
  const t0 = tiers.tier_0 || {};
  const t1 = tiers.tier_1 || {};
  const t15 = tiers.tier_1_5 || {};
  const t2 = tiers.tier_2 || {};
  const rawTtc = parsed.ttc_profiles || {};
  const rawVram = parsed.vram_profiles || {};

  const vramProfiles = {};
  for (const key of Object.keys(DEFAULT_VRAM_PROFILES)) {
    vramProfiles[key] = normalizeVramProfile(key, rawVram[key], DEFAULT_VRAM_PROFILES[key]);
  }
  for (const [key, val] of Object.entries(rawVram)) {
    if (!vramProfiles[key]) {
      vramProfiles[key] = normalizeVramProfile(key, val, DEFAULT_VRAM_PROFILES['16gb']);
    }
  }

  const highStakes = Array.isArray(parsed.high_stakes_domains) && parsed.high_stakes_domains.length > 0
    ? parsed.high_stakes_domains
    : (Array.isArray(t2.domains) ? t2.domains : ['DOM-B', 'DOM-D', 'DOM-E', 'DOM-G']);

  const policy = {
    version: String(parsed.version || '501.0.0'),
    policyPath: resolved,
    trustEscalationThreshold: Number(parsed.trust_escalation_threshold ?? 70),
    localVramGb: Number(parsed.local_vram_gb ?? 16),
    vramProfiles,
    highStakesDomains: new Set(highStakes.map((d) => String(d).toUpperCase())),
    ttcProfiles: {
      low: normalizeTtcProfile(rawTtc.low, DEFAULT_TTC_PROFILES.low),
      medium: normalizeTtcProfile(rawTtc.medium, DEFAULT_TTC_PROFILES.medium),
      high: normalizeTtcProfile(rawTtc.high, DEFAULT_TTC_PROFILES.high),
    },
    tiers: {
      tier_0: {
        label: t0.label || 'Tier-0: Zero-Exfiltration Local Fortress',
        primaryModel: t0.primary_model || 'ollama/qwen3.5:9b',
        criticModel: t0.critic_model || 'ollama/gemma4:12b',
        embeddingModel: t0.embedding_model || 'ollama/nomic-embed-text',
        cloudAllowed: Boolean(t0.cloud_allowed ?? false),
        maskRequired: Boolean(t0.mask_required ?? true),
        estimatedCostPer1MUsd: Number(t0.estimated_cost_per_1m_usd ?? 0),
        keywords: normalizeKeywordList(t0.keywords),
      },
      tier_1: {
        label: t1.label || 'Tier-1: Fast Local / OpenCode Execution',
        primaryModel: t1.primary_model || 'ollama/qwen3.5:9b',
        criticModel: t1.critic_model || 'optional',
        embeddingModel: t1.embedding_model || 'ollama/nomic-embed-text',
        cloudAllowed: Boolean(t1.cloud_allowed ?? false),
        maskRequired: Boolean(t1.mask_required ?? false),
        estimatedCostPer1MUsd: Number(t1.estimated_cost_per_1m_usd ?? 0),
        keywords: normalizeKeywordList(t1.keywords),
      },
      tier_1_5: {
        label: t15.label || 'Tier-1.5: Local Deep Reasoning (Test-Time Compute)',
        primaryModel: t15.primary_model || 'ollama/nemotron-cascade:14b',
        fallbackModel: t15.fallback_model || 'ollama/qwen3.5:9b',
        criticModel: t15.critic_model || 'ollama/gemma4:12b',
        embeddingModel: t15.embedding_model || 'ollama/nomic-embed-text',
        cloudAllowed: Boolean(t15.cloud_allowed ?? false),
        maskRequired: Boolean(t15.mask_required ?? false),
        estimatedCostPer1MUsd: Number(t15.estimated_cost_per_1m_usd ?? 0),
        keywords: normalizeKeywordList(t15.keywords),
      },
      tier_2: {
        label: t2.label || 'Tier-2: High-Stakes Hybrid Cross-Model Critic',
        primaryModel: t2.primary_model || 'google/gemini-pro',
        criticModel: t2.critic_model || 'ollama/gemma4:12b',
        embeddingModel: t2.embedding_model || 'ollama/nomic-embed-text',
        cloudAllowed: Boolean(t2.cloud_allowed ?? true),
        maskRequired: Boolean(t2.mask_required ?? true),
        estimatedCostPer1MUsd: Number(t2.estimated_cost_per_1m_usd ?? 2.5),
        keywords: normalizeKeywordList(t2.keywords),
      },
    },
  };

  routingCache.set(resolved, { mtimeMs: stat.mtimeMs, size: stat.size, policy });
  return policy;
}

function buildTtcPlan(policy, budgetKey, criticModel, vramProfile = null, explicitVramOverride = false) {
  const key = ['low', 'medium', 'high'].includes(String(budgetKey || '').toLowerCase())
    ? String(budgetKey).toLowerCase()
    : 'low';
  const prof = policy.ttcProfiles[key] || DEFAULT_TTC_PROFILES.low;
  const effectiveVram = vramProfile || resolveVramProfile(policy);
  const enforceStrictVramSwap = explicitVramOverride && effectiveVram.vramGb <= 12;
  return {
    budget: key,
    think: prof.think,
    rollouts: prof.rollouts,
    listwiseMerge: prof.listwiseMerge,
    mergerModel: prof.listwiseMerge ? criticModel : null,
    localVramGb: effectiveVram.vramGb,
    vramClass: effectiveVram.className,
    numCtx: effectiveVram.numCtx,
    outputLimit: effectiveVram.outputLimit,
    vramSchedule: enforceStrictVramSwap ? effectiveVram.vramSchedule : prof.vramSchedule,
    ollamaKeepAlive: enforceStrictVramSwap ? effectiveVram.ollamaKeepAlive : prof.ollamaKeepAlive,
  };
}

function loadEffectiveTrust(domain, trustPath = DEFAULT_TRUST_PATH, nowIso = null) {
  if (!domain || !fs.existsSync(trustPath)) {
    return { score: 85, decayedBy: 0, spotCheckRate: 0.05 };
  }
  const data = JSON.parse(fs.readFileSync(trustPath, 'utf8'));
  const cfg = data.policy || {};
  const dom = (data.domains || {})[domain.toUpperCase()];
  if (!dom) {
    return { score: 85, decayedBy: 0, spotCheckRate: 0.05 };
  }

  const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
  const lastMs = dom.last_active ? Date.parse(dom.last_active) : nowMs;
  const inactiveDays = Math.max(0, Math.floor((nowMs - lastMs) / 86400000));
  const windowDays = cfg.inactivity_decay_days || 30;
  const decayPts = cfg.inactivity_decay_points || 2;
  const decayedBy = Math.floor(inactiveDays / windowDays) * decayPts;
  const score = Math.max(cfg.min_score ?? 0, Number(dom.trust_score ?? 80) - decayedBy);

  const highTh = cfg.high_trust_threshold ?? 90;
  const lowTh = cfg.low_trust_threshold ?? 70;
  const spotCheckRate = score >= highTh
    ? (cfg.high_trust_spot_check_rate ?? 0.01)
    : score >= lowTh
      ? (cfg.standard_spot_check_rate ?? 0.05)
      : 1.0;

  return { score, decayedBy, spotCheckRate };
}

export function inferDomain(promptText) {
  const folded = foldAsciiTr(promptText);
  if (/(ihale|rfp|teklif|batna|deal-desk|sartname|sozlesme|muzakere)/.test(folded)) return 'DOM-D';
  if (/(zero-trust|red-team|threat-model|guvenlik|sunucu|network|firewall|cloud|siem)/.test(folded)) return 'DOM-E';
  if (/(tco|bom|tradeoff|strateji|karsilastir|mimari)/.test(folded)) return 'DOM-B';
  if (/(board-deck|exec-deck|yatirim|finans|butce|roi|gelir)/.test(folded)) return 'DOM-G';
  if (/(kod|refactor|script|test|bug|api|python|node|three\.js|eval|algoritma|benchmark)/.test(folded)) return 'DOM-F';
  if (/(adli|audit|log|trace|kanit)/.test(folded)) return 'DOM-A';
  if (/(operasyon|runbook|sla|otomasyon|plan)/.test(folded)) return 'DOM-C';
  return 'DOM-H';
}

export function routeTask(promptText = '', options = {}) {
  const text = String(promptText || '').trim();
  const folded = foldAsciiTr(text);
  const policy = loadRoutingMatrix(options.routingPolicyPath || DEFAULT_ROUTING_PATH);
  const explicitVramOverride = (options.vramGb !== undefined && options.vramGb !== null && options.vramGb !== '') || Boolean(process.env.AIOS_VRAM_GB);
  const vramProfile = resolveVramProfile(policy, options.vramGb ?? null);
  const domain = (options.domain || inferDomain(text)).toUpperCase();
  const trustPath = options.trustPath || DEFAULT_TRUST_PATH;
  const trustThreshold = policy.trustEscalationThreshold;
  const preferLocalTtc = Boolean(options.preferLocalTtc);
  const requestedTtc = options.ttcBudget ? String(options.ttcBudget).toLowerCase() : null;

  const trustInfo = options.trustOverride !== undefined && options.trustOverride !== null
    ? {
        score: Number(options.trustOverride),
        decayedBy: 0,
        spotCheckRate: Number(options.trustOverride) >= 90
          ? 0.01
          : Number(options.trustOverride) >= trustThreshold
            ? 0.05
            : 1.0,
      }
    : loadEffectiveTrust(domain, trustPath, options.now || null);

  const piiScan = maskText(text);
  const secretDetected = Boolean(piiScan.stats.hasSecrets);
  const piiDetected = Boolean(options.hasPii) || piiScan.stats.totalMasked > 0;
  const matchedTier0 = policy.tiers.tier_0.keywords.filter((k) => folded.includes(k));
  const matchedTier2 = policy.tiers.tier_2.keywords.filter((k) => folded.includes(k));
  const matchedTier15 = policy.tiers.tier_1_5.keywords.filter((k) => folded.includes(k));
  const matchedTier1 = policy.tiers.tier_1.keywords.filter((k) => folded.includes(k));

  const reasons = [];

  // 1. TIER-0: Zero-Exfiltration Fortress (hard privacy/secret lock overrides everything)
  if (Boolean(options.airGapped) || piiDetected || matchedTier0.length > 0) {
    const t0 = policy.tiers.tier_0;
    if (options.airGapped) reasons.push('air_gapped_flag');
    if (secretDetected) reasons.push(`secret_detected(${piiScan.stats.secretCount})`);
    if (piiDetected) reasons.push(`pii_detected(${piiScan.stats.totalMasked || 'flag'})`);
    if (matchedTier0.length > 0) reasons.push(`tier0_keywords(${matchedTier0.slice(0, 3).join(',')})`);

    const forceCritic = trustInfo.score < trustThreshold || matchedTier2.length > 0;
    if (trustInfo.score < trustThreshold) reasons.push(`trust_below_${trustThreshold}(${trustInfo.score})`);

    const ttcBudget = requestedTtc || (forceCritic ? 'high' : 'medium');
    const selectedPrimary = explicitVramOverride ? vramProfile.primaryModel : t0.primaryModel;
    const selectedCritic = explicitVramOverride ? vramProfile.criticModel : t0.criticModel;
    if (explicitVramOverride) reasons.push(`vram_profile(${vramProfile.className},num_ctx=${vramProfile.numCtx})`);
    return {
      tier: 'TIER-0',
      label: t0.label,
      domain,
      trustScore: trustInfo.score,
      spotCheckRate: trustInfo.spotCheckRate,
      requireCritic: forceCritic,
      primaryModel: selectedPrimary,
      criticModel: selectedCritic,
      embeddingModel: t0.embeddingModel,
      cloudAllowed: false,
      maskRequired: t0.maskRequired,
      estimatedCostPer1MUsd: t0.estimatedCostPer1MUsd,
      vramProfile,
      ttc: buildTtcPlan(policy, ttcBudget, selectedCritic, vramProfile, explicitVramOverride),
      policyVersion: policy.version,
      policyPath: policy.policyPath,
      reasons,
    };
  }

  // 2. TIER-1.5 (Local Deep Reasoning / TTC): $0 local deep reasoning when explicitly requested or TTC keywords match
  const isHighStakes =
    trustInfo.score < trustThreshold ||
    matchedTier2.length > 0 ||
    (policy.highStakesDomains.has(domain) && matchedTier1.length === 0);

  if (preferLocalTtc || (!isHighStakes && (matchedTier15.length > 0 || requestedTtc === 'high'))) {
    const t15 = policy.tiers.tier_1_5;
    if (preferLocalTtc) reasons.push('prefer_local_ttc');
    if (matchedTier15.length > 0) reasons.push(`tier15_keywords(${matchedTier15.slice(0, 3).join(',')})`);
    if (trustInfo.score < trustThreshold) reasons.push(`trust_below_${trustThreshold}(${trustInfo.score})`);
    if (requestedTtc === 'high') reasons.push('ttc_budget_high');

    const requireCritic = isHighStakes || trustInfo.score < trustThreshold || requestedTtc === 'high' || preferLocalTtc;
    const ttcBudget = requestedTtc || (requireCritic ? 'high' : 'medium');
    const selectedPrimary = explicitVramOverride ? vramProfile.tier15Model : t15.primaryModel;
    const selectedCritic = explicitVramOverride ? vramProfile.criticModel : t15.criticModel;
    if (explicitVramOverride) reasons.push(`vram_profile(${vramProfile.className},num_ctx=${vramProfile.numCtx})`);
    return {
      tier: 'TIER-1.5',
      label: t15.label,
      domain,
      trustScore: trustInfo.score,
      spotCheckRate: trustInfo.spotCheckRate,
      requireCritic,
      primaryModel: selectedPrimary,
      fallbackModel: t15.fallbackModel,
      criticModel: selectedCritic,
      embeddingModel: t15.embeddingModel,
      cloudAllowed: false,
      maskRequired: t15.maskRequired,
      estimatedCostPer1MUsd: t15.estimatedCostPer1MUsd,
      vramProfile,
      ttc: buildTtcPlan(policy, ttcBudget, selectedCritic, vramProfile, explicitVramOverride),
      policyVersion: policy.version,
      policyPath: policy.policyPath,
      reasons,
    };
  }

  // 3. TIER-2: High-Stakes Strategy or Trust Escalation (< threshold)
  if (isHighStakes) {
    const t2 = policy.tiers.tier_2;
    if (trustInfo.score < trustThreshold) reasons.push(`trust_below_${trustThreshold}(${trustInfo.score})`);
    if (matchedTier2.length > 0) reasons.push(`tier2_keywords(${matchedTier2.slice(0, 3).join(',')})`);
    if (policy.highStakesDomains.has(domain) && matchedTier1.length === 0) reasons.push(`high_stakes_domain(${domain})`);

    const ttcBudget = requestedTtc || 'high';
    const selectedCritic = explicitVramOverride ? vramProfile.criticModel : t2.criticModel;
    if (explicitVramOverride) reasons.push(`vram_profile(${vramProfile.className},num_ctx=${vramProfile.numCtx})`);
    return {
      tier: 'TIER-2',
      label: t2.label,
      domain,
      trustScore: trustInfo.score,
      spotCheckRate: trustInfo.spotCheckRate,
      requireCritic: true,
      primaryModel: t2.primaryModel,
      criticModel: selectedCritic,
      embeddingModel: t2.embeddingModel,
      cloudAllowed: t2.cloudAllowed,
      maskRequired: t2.maskRequired,
      estimatedCostPer1MUsd: t2.estimatedCostPer1MUsd,
      vramProfile,
      ttc: buildTtcPlan(policy, ttcBudget, selectedCritic, vramProfile, explicitVramOverride),
      policyVersion: policy.version,
      policyPath: policy.policyPath,
      reasons,
    };
  }

  // 4. TIER-1: Fast Local / OpenCode Execution ($0 TCO)
  const t1 = policy.tiers.tier_1;
  const selectedPrimary = explicitVramOverride ? vramProfile.primaryModel : t1.primaryModel;
  reasons.push(matchedTier1.length > 0 ? `tier1_keywords(${matchedTier1.slice(0, 3).join(',')})` : `default_local_tco(${domain})`);
  if (explicitVramOverride) reasons.push(`vram_profile(${vramProfile.className},num_ctx=${vramProfile.numCtx})`);
  return {
    tier: 'TIER-1',
    label: t1.label,
    domain,
    trustScore: trustInfo.score,
    spotCheckRate: trustInfo.spotCheckRate,
    requireCritic: false,
    primaryModel: selectedPrimary,
    criticModel: t1.criticModel,
    embeddingModel: t1.embeddingModel,
    cloudAllowed: t1.cloudAllowed,
    maskRequired: t1.maskRequired,
    estimatedCostPer1MUsd: t1.estimatedCostPer1MUsd,
    vramProfile,
    ttc: buildTtcPlan(policy, requestedTtc || 'low', t1.criticModel, vramProfile, explicitVramOverride),
    policyVersion: policy.version,
    policyPath: policy.policyPath,
    reasons,
  };
}
