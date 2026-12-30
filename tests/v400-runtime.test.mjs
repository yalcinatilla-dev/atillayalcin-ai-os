import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { routeTask } from '../lib/model-router.mjs';
import { recordDecisionChain, queryContextGraph } from '../lib/context-graph.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(PKG_ROOT, 'bin', 'cli.mjs');

test('v400.0.0 Pillar 1: Dynamic Context Graph links ADR -> Command -> Model -> Outcome and retrieves semantically offline', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-graph-'));
  const graphPath = path.join(tmpDir, 'context_graph.json');
  try {
    const rec = await recordDecisionChain(graphPath, {
      adrId: 'ADR-0042',
      title: 'SIEM ihalesi otomatik yenileme ve egress maliyeti redline karari',
      domain: 'DOM-D',
      command: '/tco-crush',
      model: 'ollama/qwen3.5:9b',
      modelScore: 93,
      outcome: 'approved',
      savings: '$48,000/yil tasarruf',
      chatId: 'b0a01371',
      chatTitle: 'SIEM Sartname Stratejisi',
      useOllama: false,
    });
    assert.equal(rec.adrId, 'ADR-0042');
    assert.ok(rec.nodeCount >= 5);
    assert.ok(rec.edgeCount >= 4);

    const res = await queryContextGraph(graphPath, 'SIEM ihale egress tasarruf', { domain: 'DOM-D', topK: 3 });
    assert.ok(res.results.length >= 1);
    assert.equal(res.results[0].node.id, 'ADR-0042');
    assert.equal(res.results[0].node.metadata.savings, '$48,000/yil tasarruf');
    assert.ok(res.results[0].links.some((l) => l.relation === 'EXECUTED_WITH' && l.target.id === 'CMD:/tco-crush'));
    assert.ok(res.results[0].links.some((l) => l.relation === 'REFERENCES_CHAT' && l.target.id === 'CHAT:b0a01371'));

    // CLI graph query end-to-end
    const cliOut = execFileSync(
      process.execPath,
      [CLI, 'graph', 'query', 'SIEM ihale', '--graph', graphPath, '--json'],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(cliOut);
    assert.equal(parsed.results[0].node.id, 'ADR-0042');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v400.0.0 Pillar 2: Deterministic Trust & Decay Engine enforces 1%, 5%, calendar decay, and <70 Cross-Model Critic', () => {
  const selfTestOut = execFileSync(process.execPath, [CLI, 'trust', '--self-test'], { encoding: 'utf8' });
  assert.match(selfTestOut, /guardrail_engine\.py self-test passed/);

  const statusOut = execFileSync(process.execPath, [CLI, 'trust', 'status', '--now', '2026-12-26', '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(statusOut);
  assert.equal(parsed.domains.length, 8);
  const domF = parsed.domains.find((d) => d.domain === 'DOM-F');
  assert.equal(domF.mode, 'LOW_TCO_AUTONOMOUS');
  assert.equal(domF.spot_check_rate, 0.01);
});

test('v400.0.0 Pillar 3: Dynamic Model & TCO Router enforces Tier-0 PII lock, Tier-1 fast local, and Tier-2 escalation', () => {
  // Tier-0: PII or tender keyword strictly blocks cloud
  const t0 = routeTask('Tedarikci ihale sartnamesi IBAN: TR33 0006 1005 1978 6457 8413 26 analiz et');
  assert.equal(t0.tier, 'TIER-0');
  assert.equal(t0.cloudAllowed, false);
  assert.equal(t0.maskRequired, true);
  assert.equal(t0.primaryModel, 'ollama/qwen3.5:9b');

  // Tier-1: Fast local code task with high trust -> $0 TCO
  const t1 = routeTask('Bu Python script icindeki format bug duzelt ve test yaz', { domain: 'DOM-F', trustOverride: 92 });
  assert.equal(t1.tier, 'TIER-1');
  assert.equal(t1.cloudAllowed, false);
  assert.equal(t1.estimatedCostPer1MUsd, 0);

  // Tier-2: Trust below 70 forces Cross-Model Critic escalation
  const t2 = routeTask('Yeni bulut mimari strateji ve risk degerlendirmesi yap', { domain: 'DOM-E', trustOverride: 65 });
  assert.equal(t2.tier, 'TIER-2');
  assert.equal(t2.requireCritic, true);
  assert.equal(t2.maskRequired, true);
  assert.equal(t2.criticModel, 'ollama/gemma4:12b');

  // CLI route --json
  const routeOut = execFileSync(
    process.execPath,
    [CLI, 'route', 'KVKK teklif sozlesme incele', '--json'],
    { encoding: 'utf8' }
  );
  const parsedRoute = JSON.parse(routeOut);
  assert.equal(parsedRoute.tier, 'TIER-0');
  assert.equal(parsedRoute.cloudAllowed, false);
});

test('v400.0.0 Pillar 4: Spec-Driven modular root files (GEMINI.md, policies/, adr/) exist and are compact', () => {
  const pkgVersion = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;
  const geminiMd = fs.readFileSync(path.join(PKG_ROOT, 'GEMINI.md'), 'utf8');
  assert.ok(geminiMd.includes(`v${pkgVersion}`), `GEMINI.md should reference v${pkgVersion}`);
  assert.ok(geminiMd.length < 4000, 'Root GEMINI.md must stay compact to prevent context bloat');
  assert.ok(fs.existsSync(path.join(PKG_ROOT, 'policies', 'trust_decay.json')));
  assert.ok(fs.existsSync(path.join(PKG_ROOT, 'policies', 'routing_matrix.yaml')));
  assert.ok(fs.existsSync(path.join(PKG_ROOT, 'policies', 'mcp_allowlist.json')));
  assert.ok(fs.existsSync(path.join(PKG_ROOT, 'adr', 'ADR-0001-v400-deterministic-runtime.md')));
});
