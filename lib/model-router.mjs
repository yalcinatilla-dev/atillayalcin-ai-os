/**
 * ATILLAYALCIN_AI_OS v400.0.0 — Dynamic Model & TCO Router
 * Zero runtime dependencies. Combines KVKK/PII detection (lib/kvkk-masker.mjs),
 * domain trust scores (policies/trust_decay.json), and Tier-0/1/2 TCO routing.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { maskText } from './kvkk-masker.mjs';
import { foldAsciiTr } from './knowledge-pool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const DEFAULT_TRUST_PATH = path.join(PKG_ROOT, 'policies', 'trust_decay.json');

const TIER0_KEYWORDS = [
  'ihale', 'sartname', 'sozlesme', 'teklif', 'kvkk', 'tckn', 'iban',
  'gizli', 'confidential', 'rfp', 'redline', 'shred', 'vergi no', 'vkn',
];

const TIER2_KEYWORDS = [
  'full-audit', 'red-team', 'threat-model', 'board-deck', 'exec-deck',
  'batna', 'deal-desk', 'strateji', 'mimari', 'yatirim', 'tco', 'bom', 'risk',
];

const TIER1_KEYWORDS = [
  'kod', 'refactor', 'test', 'sablon', 'script', 'bug', 'fix', 'format', 'ozet', 'css', 'html',
];

const HIGH_STAKES_DOMAINS = new Set(['DOM-B', 'DOM-D', 'DOM-E', 'DOM-G']);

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
  if (/(kod|refactor|script|test|bug|api|python|node|three\.js|eval)/.test(folded)) return 'DOM-F';
  if (/(adli|audit|log|trace|kanit)/.test(folded)) return 'DOM-A';
  if (/(operasyon|runbook|sla|otomasyon|plan)/.test(folded)) return 'DOM-C';
  return 'DOM-H';
}

export function routeTask(promptText = '', options = {}) {
  const text = String(promptText || '').trim();
  const folded = foldAsciiTr(text);
  const domain = (options.domain || inferDomain(text)).toUpperCase();
  const trustPath = options.trustPath || DEFAULT_TRUST_PATH;
  const trustInfo = options.trustOverride !== undefined && options.trustOverride !== null
    ? {
        score: Number(options.trustOverride),
        decayedBy: 0,
        spotCheckRate: Number(options.trustOverride) >= 90 ? 0.01 : Number(options.trustOverride) >= 70 ? 0.05 : 1.0,
      }
    : loadEffectiveTrust(domain, trustPath, options.now || null);

  const piiScan = maskText(text);
  const piiDetected = Boolean(options.hasPii) || piiScan.stats.totalMasked > 0;
  const matchedTier0 = TIER0_KEYWORDS.filter((k) => folded.includes(k));
  const matchedTier2 = TIER2_KEYWORDS.filter((k) => folded.includes(k));
  const matchedTier1 = TIER1_KEYWORDS.filter((k) => folded.includes(k));

  const reasons = [];

  // 1. TIER-0: Zero-Exfiltration Fortress (hard privacy lock overrides everything)
  if (Boolean(options.airGapped) || piiDetected || matchedTier0.length > 0) {
    if (options.airGapped) reasons.push('air_gapped_flag');
    if (piiDetected) reasons.push(`pii_detected(${piiScan.stats.totalMasked || 'flag'})`);
    if (matchedTier0.length > 0) reasons.push(`tier0_keywords(${matchedTier0.slice(0, 3).join(',')})`);

    const forceCritic = trustInfo.score < 70 || matchedTier2.length > 0;
    if (trustInfo.score < 70) reasons.push(`trust_below_70(${trustInfo.score})`);

    return {
      tier: 'TIER-0',
      label: 'Zero-Exfiltration Local Fortress',
      domain,
      trustScore: trustInfo.score,
      spotCheckRate: trustInfo.spotCheckRate,
      requireCritic: forceCritic,
      primaryModel: 'ollama/qwen3.5:9b',
      criticModel: 'ollama/gemma4:12b',
      embeddingModel: 'ollama/nomic-embed-text',
      cloudAllowed: false,
      maskRequired: true,
      estimatedCostPer1MUsd: 0,
      reasons,
    };
  }

  // 2. TIER-2: High-Stakes Strategy or Trust Escalation (<70)
  if (trustInfo.score < 70 || matchedTier2.length > 0 || (HIGH_STAKES_DOMAINS.has(domain) && matchedTier1.length === 0)) {
    if (trustInfo.score < 70) reasons.push(`trust_below_70(${trustInfo.score})`);
    if (matchedTier2.length > 0) reasons.push(`tier2_keywords(${matchedTier2.slice(0, 3).join(',')})`);
    if (HIGH_STAKES_DOMAINS.has(domain) && matchedTier1.length === 0) reasons.push(`high_stakes_domain(${domain})`);

    return {
      tier: 'TIER-2',
      label: 'High-Stakes Hybrid Cross-Model Critic',
      domain,
      trustScore: trustInfo.score,
      spotCheckRate: trustInfo.spotCheckRate,
      requireCritic: true,
      primaryModel: 'google/gemini-pro',
      criticModel: 'ollama/gemma4:12b',
      embeddingModel: 'ollama/nomic-embed-text',
      cloudAllowed: true,
      maskRequired: true,
      estimatedCostPer1MUsd: 2.5,
      reasons,
    };
  }

  // 3. TIER-1: Fast Local / OpenCode Execution ($0 TCO)
  reasons.push(matchedTier1.length > 0 ? `tier1_keywords(${matchedTier1.slice(0, 3).join(',')})` : `default_local_tco(${domain})`);
  return {
    tier: 'TIER-1',
    label: 'Fast Local / OpenCode Execution',
    domain,
    trustScore: trustInfo.score,
    spotCheckRate: trustInfo.spotCheckRate,
    requireCritic: false,
    primaryModel: 'ollama/qwen3.5:9b',
    criticModel: 'optional',
    embeddingModel: 'ollama/nomic-embed-text',
    cloudAllowed: false,
    maskRequired: false,
    estimatedCostPer1MUsd: 0,
    reasons,
  };
}
