/**
 * ATILLAYALCIN_AI_OS v410.0.0 — State-Aware Dual Memory & Dynamic Context Graph
 * Zero runtime dependencies. Connects ADR -> Command -> Model Score -> Outcome (+ Drive KB Chats)
 * with explicit SUPERSEDES / CONTRADICTS temporal state tracking (StateMemBench-inspired),
 * validity windows, 2-hop graph traversal, and Ollama `nomic-embed-text` + Turkish cosine fallback.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { foldAsciiTr } from './knowledge-pool.mjs';

export function createEmptyGraph() {
  return {
    schema_version: '410.0.0',
    updated_at: new Date().toISOString(),
    nodes: [],
    edges: [],
  };
}

export function loadGraph(graphPath) {
  if (!graphPath || !fs.existsSync(graphPath)) {
    return createEmptyGraph();
  }
  const parsed = JSON.parse(fs.readFileSync(graphPath, 'utf8'));
  return {
    schema_version: parsed.schema_version || '410.0.0',
    updated_at: parsed.updated_at || new Date().toISOString(),
    nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
    edges: Array.isArray(parsed.edges) ? parsed.edges : [],
  };
}

export function saveGraph(graphPath, graph) {
  fs.mkdirSync(path.dirname(path.resolve(graphPath)), { recursive: true });
  graph.schema_version = '410.0.0';
  graph.updated_at = new Date().toISOString();
  fs.writeFileSync(graphPath, `${JSON.stringify(graph, null, 2)}\n`, 'utf8');
}

function upsertNode(graph, node) {
  const idx = graph.nodes.findIndex((n) => n.id === node.id);
  if (idx !== -1) {
    const prev = graph.nodes[idx];
    graph.nodes[idx] = {
      ...prev,
      ...node,
      metadata: { ...(prev.metadata || {}), ...(node.metadata || {}) },
    };
    return graph.nodes[idx];
  }
  graph.nodes.push(node);
  return node;
}

function upsertEdge(graph, edge) {
  const exists = graph.edges.find(
    (e) => e.from === edge.from && e.to === edge.to && e.relation === edge.relation
  );
  if (!exists) {
    graph.edges.push({ ...edge, createdAt: edge.createdAt || new Date().toISOString() });
  }
}

export function tokenizeTr(text) {
  return foldAsciiTr(text)
    .replace(/[^a-z0-9/._-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function localTermFreq(text) {
  const tokens = tokenizeTr(text);
  const tf = {};
  for (const tok of tokens) {
    tf[tok] = (tf[tok] || 0) + 1;
  }
  return tf;
}

export function sparseCosine(tfA, tfB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  let matchedTerms = 0;
  const keysA = Object.keys(tfA);
  const keysB = Object.keys(tfB);
  for (const k of keysA) {
    const a = tfA[k];
    normA += a * a;
    if (tfB[k]) {
      dot += a * tfB[k];
      matchedTerms += 1;
    } else if (k.length >= 4) {
      const stemHit = keysB.find((kb) => kb.startsWith(k) || (kb.length >= 4 && k.startsWith(kb)));
      if (stemHit) {
        dot += a * tfB[stemHit] * 0.85;
        matchedTerms += 1;
      }
    }
  }
  for (const k of keysB) {
    const b = tfB[k];
    normB += b * b;
  }
  if (normA === 0 || normB === 0 || matchedTerms === 0) return 0;
  const cos = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  const coverage = matchedTerms / keysA.length;
  return 0.5 * cos + 0.5 * coverage;
}

export function denseCosine(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function embedWithOllama(text, options = {}) {
  const host = (options.host || process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const model = options.model || 'nomic-embed-text';
  try {
    const res = await fetch(`${host}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: String(text || '').slice(0, 6000) }),
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.embedding) && data.embedding.length > 0 ? data.embedding : null;
  } catch {
    return null;
  }
}

function normalizeIdList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  return String(val)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function applySupersessionInGraph(graph, oldAdrId, newAdrId, now, reason = '') {
  const oldNode = graph.nodes.find((n) => n.id === oldAdrId);
  if (oldNode) {
    oldNode.status = 'superseded';
    oldNode.metadata = {
      ...(oldNode.metadata || {}),
      supersededBy: newAdrId,
      supersededAt: now,
      ...(reason ? { supersedeReason: reason } : {}),
    };
  }
  upsertEdge(graph, {
    from: newAdrId,
    to: oldAdrId,
    relation: 'SUPERSEDES',
    weight: 1.0,
    ...(reason ? { reason } : {}),
    createdAt: now,
  });
  return Boolean(oldNode);
}

export function supersedeDecision(graphPath, oldAdrId, newAdrId, options = {}) {
  const graph = loadGraph(graphPath);
  const now = options.now || new Date().toISOString();
  const reason = options.reason || '';
  const oldNode = graph.nodes.find((n) => n.id === oldAdrId);
  const newNode = graph.nodes.find((n) => n.id === newAdrId);
  if (!oldNode) {
    throw new Error(`Target ADR to supersede not found: ${oldAdrId}`);
  }
  if (!newNode) {
    throw new Error(`Replacement ADR not found: ${newAdrId}`);
  }
  applySupersessionInGraph(graph, oldAdrId, newAdrId, now, reason);
  saveGraph(graphPath, graph);
  return {
    superseded: oldAdrId,
    supersededBy: newAdrId,
    reason,
    updatedAt: now,
  };
}

export async function recordDecisionChain(graphPath, payload = {}) {
  const graph = loadGraph(graphPath);
  const now = payload.createdAt || new Date().toISOString();
  const hash = crypto
    .createHash('sha256')
    .update(`${payload.title || ''}:${payload.command || ''}:${now}`)
    .digest('hex')
    .slice(0, 8);

  const adrId = payload.adrId || `ADR-${hash}`;
  const domain = (payload.domain || 'DOM-B').toUpperCase();
  const command = payload.command || '/tco';
  const model = payload.model || 'ollama/qwen3.5:9b';
  const modelScore = payload.modelScore ?? null;
  const outcome = payload.outcome || 'verified';
  const savings = payload.savings || '';
  const notes = payload.notes || '';
  const status = payload.status || 'active';
  const validFrom = payload.validFrom || now;
  const validUntil = payload.validUntil || null;
  const supersedesList = normalizeIdList(payload.supersedes);
  const contradictsList = normalizeIdList(payload.contradicts);
  const searchableText = [adrId, payload.title || '', domain, command, model, outcome, savings, notes].join(' ');

  let embedding = null;
  if (payload.useOllama) {
    embedding = await embedWithOllama(searchableText, { model: payload.embeddingModel });
  }

  upsertNode(graph, {
    id: adrId,
    type: 'ADR',
    label: payload.title || adrId,
    domain,
    status,
    validFrom,
    validUntil,
    text: searchableText,
    metadata: {
      savings,
      notes,
      outcome,
      model,
      modelScore,
      command,
      ...(supersedesList.length > 0 ? { supersedes: supersedesList } : {}),
    },
    embedding,
    createdAt: now,
  });

  const cmdNodeId = `CMD:${command}`;
  upsertNode(graph, {
    id: cmdNodeId,
    type: 'COMMAND',
    label: command,
    domain,
    createdAt: now,
  });
  upsertEdge(graph, { from: adrId, to: cmdNodeId, relation: 'EXECUTED_WITH', weight: 1.0, createdAt: now });

  const modelNodeId = `MODEL:${model}`;
  upsertNode(graph, {
    id: modelNodeId,
    type: 'MODEL',
    label: model,
    metadata: { lastScore: modelScore },
    createdAt: now,
  });
  upsertEdge(graph, { from: cmdNodeId, to: modelNodeId, relation: 'EVALUATED_BY', weight: Number(modelScore || 1), createdAt: now });

  const outcomeNodeId = `OUTCOME:${adrId}`;
  upsertNode(graph, {
    id: outcomeNodeId,
    type: 'OUTCOME',
    label: savings ? `${outcome} (${savings})` : outcome,
    domain,
    metadata: { outcome, savings, notes, modelScore },
    createdAt: now,
  });
  upsertEdge(graph, { from: adrId, to: outcomeNodeId, relation: 'PRODUCED', weight: 1.0, createdAt: now });

  if (payload.chatId) {
    const chatNodeId = `CHAT:${payload.chatId}`;
    upsertNode(graph, {
      id: chatNodeId,
      type: 'CHAT',
      label: payload.chatTitle || payload.chatId,
      domain,
      createdAt: now,
    });
    upsertEdge(graph, { from: adrId, to: chatNodeId, relation: 'REFERENCES_CHAT', weight: 1.0, createdAt: now });
  }

  // StateMemBench-inspired temporal supersession & contradiction edges
  const supersededIds = [];
  for (const oldId of supersedesList) {
    applySupersessionInGraph(graph, oldId, adrId, now, payload.supersedeReason || notes);
    supersededIds.push(oldId);
  }

  for (const conflictId of contradictsList) {
    const conflictNode = graph.nodes.find((n) => n.id === conflictId);
    if (conflictNode && conflictNode.status !== 'superseded') {
      conflictNode.status = 'contested';
    }
    upsertEdge(graph, { from: adrId, to: conflictId, relation: 'CONTRADICTS', weight: 1.0, createdAt: now });
  }

  saveGraph(graphPath, graph);
  return {
    adrId,
    domain,
    command,
    model,
    outcome,
    savings,
    status,
    validUntil,
    supersededIds,
    embeddingUsed: Boolean(embedding),
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
  };
}

function isNodeExpired(node, nowMs) {
  if (!node.validUntil) return false;
  const expMs = Date.parse(node.validUntil);
  return Number.isFinite(expMs) && nowMs > expMs;
}

export async function queryContextGraph(graphPath, query, options = {}) {
  const graph = loadGraph(graphPath);
  const q = String(query || '').trim();
  const topK = Math.max(1, Number.parseInt(String(options.topK ?? 5), 10) || 5);
  const filterDomain = options.domain ? String(options.domain).toUpperCase() : null;
  const includeSuperseded = Boolean(options.includeSuperseded);
  const includeExpired = Boolean(options.includeExpired);
  const nowMs = options.now ? Date.parse(options.now) : Date.now();

  const queryEmbedding = options.useOllama ? await embedWithOllama(q, { model: options.embeddingModel }) : null;
  const queryTf = localTermFreq(q);

  const candidates = graph.nodes.filter((n) => n.type === 'ADR' || n.type === 'CHAT');
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const edgesByFrom = new Map();
  for (const e of graph.edges) {
    if (!edgesByFrom.has(e.from)) edgesByFrom.set(e.from, []);
    edgesByFrom.get(e.from).push(e);
  }

  const scored = [];
  let filteredSupersededCount = 0;
  let filteredExpiredCount = 0;

  for (const node of candidates) {
    if (filterDomain && node.domain && node.domain !== filterDomain) continue;

    const status = node.status || 'active';
    const expired = isNodeExpired(node, nowMs);

    if (status === 'superseded' && !includeSuperseded) {
      filteredSupersededCount += 1;
      continue;
    }
    if (expired && !includeExpired) {
      filteredExpiredCount += 1;
      continue;
    }

    let sim = 0;
    let method = 'local-cosine';
    if (queryEmbedding && Array.isArray(node.embedding) && node.embedding.length === queryEmbedding.length) {
      sim = denseCosine(queryEmbedding, node.embedding);
      method = 'ollama-nomic-embed';
    } else {
      sim = sparseCosine(queryTf, localTermFreq(node.text || node.label || ''));
    }

    if (sim > 0) {
      const typeBoost = node.type === 'ADR' ? 1.25 : 1.0;
      const statePenalty = status === 'superseded' ? 0.45 : expired ? 0.6 : status === 'contested' ? 0.85 : 1.0;
      const weighted = Math.min(1, sim * typeBoost * statePenalty);

      // 1-hop outgoing links
      const hop1 = (edgesByFrom.get(node.id) || []).map((e) => ({
        relation: e.relation,
        target: nodeById.get(e.to) || { id: e.to },
      }));

      // 2-hop traversal (e.g. ADR -> CMD -> MODEL)
      const hop2 = [];
      for (const link of hop1) {
        const nextEdges = edgesByFrom.get(link.target.id) || [];
        for (const ne of nextEdges) {
          hop2.push({
            via: link.target.id,
            relation: ne.relation,
            target: nodeById.get(ne.to) || { id: ne.to },
          });
        }
      }

      scored.push({
        score: Number(weighted.toFixed(4)),
        method,
        node: {
          id: node.id,
          type: node.type,
          label: node.label,
          domain: node.domain,
          status,
          expired,
          validFrom: node.validFrom || node.createdAt,
          validUntil: node.validUntil || null,
          supersededBy: node.metadata?.supersededBy || null,
          metadata: node.metadata || {},
          createdAt: node.createdAt,
        },
        links: hop1,
        hop2Links: hop2,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return {
    graphPath,
    query: q,
    embeddingMode: queryEmbedding ? 'ollama-nomic-embed' : 'local-deterministic-cosine',
    totalNodes: graph.nodes.length,
    totalEdges: graph.edges.length,
    filteredSupersededCount,
    filteredExpiredCount,
    results: scored.slice(0, topK),
  };
}
