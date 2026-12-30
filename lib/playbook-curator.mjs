/**
 * ATILLAYALCIN_AI_OS v410.0.0 — ACE (Agentic Context Engineering) Playbook Delta Curator
 * Zero runtime dependencies. Inspired by ACE (ICLR 2026): prevents brevity bias and
 * context collapse by maintaining itemized, inspectable per-domain playbooks updated via
 * deterministic delta merges (never monolithic LLM rewrites), preserving KV-cache stability.
 */

import fs from 'node:fs';
import path from 'node:path';
import { localTermFreq, sparseCosine } from './context-graph.mjs';

const VALID_DOMAINS = new Set(['DOM-A', 'DOM-B', 'DOM-C', 'DOM-D', 'DOM-E', 'DOM-F', 'DOM-G', 'DOM-H']);

function normalizeDomain(domain) {
  const dom = String(domain || 'DOM-B').trim().toUpperCase();
  if (!VALID_DOMAINS.has(dom)) {
    throw new Error(`Invalid domain for playbook: ${dom}. Expected DOM-A..DOM-H.`);
  }
  return dom;
}

export function resolvePlaybookPath(playbooksDir, domain) {
  const dom = normalizeDomain(domain);
  return path.join(path.resolve(playbooksDir), `${dom}.json`);
}

export function loadPlaybook(playbooksDir, domain) {
  const dom = normalizeDomain(domain);
  const filePath = resolvePlaybookPath(playbooksDir, dom);
  if (!fs.existsSync(filePath)) {
    return {
      schema_version: '410.0.0',
      domain: dom,
      updated_at: new Date().toISOString(),
      next_seq: 1,
      bullets: [],
    };
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return {
    schema_version: parsed.schema_version || '410.0.0',
    domain: dom,
    updated_at: parsed.updated_at || new Date().toISOString(),
    next_seq: Number(parsed.next_seq || (Array.isArray(parsed.bullets) ? parsed.bullets.length + 1 : 1)),
    bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
  };
}

export function savePlaybook(playbooksDir, domain, playbook) {
  const filePath = resolvePlaybookPath(playbooksDir, domain);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  playbook.schema_version = '410.0.0';
  playbook.updated_at = new Date().toISOString();
  fs.writeFileSync(filePath, `${JSON.stringify(playbook, null, 2)}\n`, 'utf8');
  return filePath;
}

/**
 * Deterministic Curator Delta Merge:
 * - If an active bullet has cosine similarity >= dedupThreshold (default 0.78),
 *   merges into the existing bullet (increments helpful counter + links ADR) instead of bloating context.
 * - Otherwise appends a new stable-ID bullet (KV-cache friendly append-only prefix).
 */
export function addPlaybookBullet(playbooksDir, domain, payload = {}) {
  const dom = normalizeDomain(domain);
  const rule = String(payload.rule || '').trim();
  if (!rule) {
    throw new Error('Playbook bullet requires non-empty `rule` text.');
  }

  const pb = loadPlaybook(playbooksDir, dom);
  const now = payload.now || new Date().toISOString();
  const dedupThreshold = Number(payload.dedupThreshold ?? 0.78);
  const newTf = localTermFreq(rule);

  let bestMatch = null;
  let bestSim = 0;
  for (const b of pb.bullets) {
    if (b.status === 'retired') continue;
    const sim = sparseCosine(newTf, localTermFreq(b.rule));
    if (sim > bestSim) {
      bestSim = sim;
      bestMatch = b;
    }
  }

  if (bestMatch && bestSim >= dedupThreshold) {
    bestMatch.helpful = Number(bestMatch.helpful || 0) + 1;
    bestMatch.updatedAt = now;
    if (payload.sourceAdr && !bestMatch.sourceAdrs.includes(payload.sourceAdr)) {
      bestMatch.sourceAdrs.push(payload.sourceAdr);
    }
    const filePath = savePlaybook(playbooksDir, dom, pb);
    return {
      action: 'merged',
      similarity: Number(bestSim.toFixed(4)),
      bullet: bestMatch,
      filePath,
    };
  }

  const seq = pb.next_seq;
  pb.next_seq = seq + 1;
  const id = `PB-${dom}-${String(seq).padStart(3, '0')}`;
  const bullet = {
    id,
    section: String(payload.section || 'strategies').trim().toLowerCase(),
    rule,
    helpful: 1,
    harmful: 0,
    status: 'active',
    tags: Array.isArray(payload.tags) ? payload.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    sourceAdrs: payload.sourceAdr ? [String(payload.sourceAdr).trim()] : [],
    createdAt: now,
    updatedAt: now,
  };
  pb.bullets.push(bullet);
  const filePath = savePlaybook(playbooksDir, dom, pb);
  return {
    action: 'added',
    similarity: Number(bestSim.toFixed(4)),
    bullet,
    filePath,
  };
}

/**
 * Reflector Feedback Update:
 * Tracks helpful/harmful signals per bullet and auto-retires noisy/harmful bullets
 * (harmful >= 3 and harmful > helpful) without touching healthy bullets.
 */
export function applyPlaybookFeedback(playbooksDir, domain, bulletId, verdict, options = {}) {
  const dom = normalizeDomain(domain);
  const normVerdict = String(verdict || '').trim().toLowerCase();
  if (normVerdict !== 'helpful' && normVerdict !== 'harmful') {
    throw new Error("Verdict must be 'helpful' or 'harmful'.");
  }

  const pb = loadPlaybook(playbooksDir, dom);
  const bullet = pb.bullets.find((b) => b.id === bulletId);
  if (!bullet) {
    throw new Error(`Playbook bullet not found: ${bulletId} in ${dom}`);
  }

  const now = options.now || new Date().toISOString();
  if (normVerdict === 'helpful') {
    bullet.helpful = Number(bullet.helpful || 0) + 1;
    if (bullet.status === 'retired' && bullet.helpful >= bullet.harmful) {
      bullet.status = 'active';
    }
  } else {
    bullet.harmful = Number(bullet.harmful || 0) + 1;
    if (bullet.harmful >= 3 && bullet.harmful > bullet.helpful) {
      bullet.status = 'retired';
    }
  }
  bullet.updatedAt = now;

  const filePath = savePlaybook(playbooksDir, dom, pb);
  return { bullet, filePath };
}

/**
 * Renders an append-stable, KV-cache-friendly Markdown playbook block for agent context injection.
 * Preserves creation ID order for active bullets above threshold to maximize prompt prefix reuse.
 */
export function renderPlaybookPrompt(playbooksDir, domain, options = {}) {
  const dom = normalizeDomain(domain);
  const pb = loadPlaybook(playbooksDir, dom);
  const maxBullets = Math.max(1, Number.parseInt(String(options.maxBullets ?? 15), 10) || 15);
  const includeRetired = Boolean(options.includeRetired);

  const selected = pb.bullets
    .filter((b) => includeRetired || b.status !== 'retired')
    .slice(0, maxBullets);

  const lines = [`## ACE Domain Playbook (${dom}) — ${selected.length} active rule(s)`];
  if (selected.length === 0) {
    lines.push('- (Henuz kayitli oyun kitabi kurali yok.)');
  } else {
    for (const b of selected) {
      const adrTag = b.sourceAdrs && b.sourceAdrs.length > 0 ? ` | ADR: ${b.sourceAdrs.join(',')}` : '';
      lines.push(`- [${b.id} | ${b.section} | +${b.helpful}/-${b.harmful}${adrTag}] ${b.rule}`);
    }
  }

  return {
    domain: dom,
    count: selected.length,
    totalBullets: pb.bullets.length,
    retiredCount: pb.bullets.filter((b) => b.status === 'retired').length,
    markdown: `${lines.join('\n')}\n`,
  };
}

export function getPlaybooksStatus(playbooksDir) {
  const root = path.resolve(playbooksDir);
  const domains = [];
  if (fs.existsSync(root)) {
    for (const file of fs.readdirSync(root).sort()) {
      if (!file.endsWith('.json')) continue;
      const dom = file.slice(0, -5).toUpperCase();
      if (!VALID_DOMAINS.has(dom)) continue;
      const pb = loadPlaybook(root, dom);
      domains.push({
        domain: dom,
        active: pb.bullets.filter((b) => b.status !== 'retired').length,
        retired: pb.bullets.filter((b) => b.status === 'retired').length,
        total: pb.bullets.length,
        updatedAt: pb.updated_at,
      });
    }
  }
  return { playbooksDir: root, domains };
}
