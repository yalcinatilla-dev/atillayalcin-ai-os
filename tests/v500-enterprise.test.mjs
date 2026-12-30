import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { handleJsonRpcRequest } from '../lib/mcp-server.mjs';
import { getA2AAgentCard } from '../lib/a2a-cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(PKG_ROOT, 'bin', 'cli.mjs');

test('v500.0.0 Pillar 1: Hash-chained JSONL telemetry, (domain, model) isolation, and tamper detection', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v500-trust-'));
  const polPath = path.join(tmpDir, 'trust_decay.json');
  const telPath = path.join(tmpDir, 'aios_telemetry.jsonl');
  fs.copyFileSync(path.join(PKG_ROOT, 'policies', 'trust_decay.json'), polPath);

  try {
    // Record pass for strong model and repeated fails for weak model in same domain DOM-D
    const r1 = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trust', 'record', '--domain', 'DOM-D', '--command', '/rfp-shred',
      '--outcome', 'pass', '--model', 'ollama/nemotron-cascade:14b',
      '--policy', polPath, '--telemetry', telPath, '--now', '2026-12-30', '--json',
    ], { encoding: 'utf8' }));
    assert.equal(r1.seq, 1);
    assert.equal(r1.prev_hash, 'GENESIS');
    assert.equal(r1.score_after, 84);

    const r2 = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trust', 'record', '--domain', 'DOM-D', '--command', '/rfp-shred',
      '--outcome', 'fail', '--model', 'ollama/tiny:1b',
      '--policy', polPath, '--telemetry', telPath, '--now', '2026-12-30', '--json',
    ], { encoding: 'utf8' }));
    assert.equal(r2.seq, 2);
    assert.equal(r2.prev_hash, r1.event_hash);

    execFileSync(process.execPath, [
      CLI, 'trust', 'record', '--domain', 'DOM-D', '--command', '/rfp-shred',
      '--outcome', 'fail', '--model', 'ollama/tiny:1b',
      '--policy', polPath, '--telemetry', telPath, '--now', '2026-12-30', '--json',
    ], { encoding: 'utf8' });

    // Weak model drops below 70 -> FORCE_CROSS_MODEL_CRITIC; strong model stays 84 -> STANDARD_AUDIT
    const weakCheck = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trust', 'check', '--domain', 'DOM-D', '--model', 'ollama/tiny:1b',
      '--policy', polPath, '--now', '2026-12-30', '--json',
    ], { encoding: 'utf8' }));
    const strongCheck = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trust', 'check', '--domain', 'DOM-D', '--model', 'ollama/nemotron-cascade:14b',
      '--policy', polPath, '--now', '2026-12-30', '--json',
    ], { encoding: 'utf8' }));
    assert.equal(weakCheck.mode, 'FORCE_CROSS_MODEL_CRITIC');
    assert.equal(strongCheck.effective_score, 84);
    assert.equal(strongCheck.mode, 'STANDARD_AUDIT');

    // Verify intact hash chain via CLI
    const chainOk = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trust', 'verify-chain', '--telemetry', telPath, '--json',
    ], { encoding: 'utf8' }));
    assert.equal(chainOk.valid, true);
    assert.equal(chainOk.events_verified, 3);

    // Tamper line 2 and verify CLI verify-chain returns exit code 2
    const lines = fs.readFileSync(telPath, 'utf8').trim().split(/\r?\n/);
    lines[1] = lines[1].replace('"outcome":"fail"', '"outcome":"pass"');
    fs.writeFileSync(telPath, lines.join('\n') + '\n', 'utf8');

    const badRes = spawnSync(process.execPath, [CLI, 'trust', 'verify-chain', '--telemetry', telPath, '--json'], { encoding: 'utf8' });
    assert.equal(badRes.status, 2);
    const badParsed = JSON.parse(badRes.stdout);
    assert.equal(badParsed.valid, false);
    assert.ok(badParsed.errors.some((e) => e.code === 'HASH_MISMATCH'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v500.0.0 Pillar 2: EU AI Act + KVKK Art. 11 Compliance Receipt sealing & tamper verification', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v500-seal-'));
  try {
    const adrFile = path.join(tmpDir, 'ADR-0500.md');
    const mapFile = path.join(tmpDir, 'ADR-0500.kvkk-map.json');
    const recFile = path.join(tmpDir, 'ADR-0500.receipt.json');
    fs.writeFileSync(adrFile, '# ADR-0500\nYerel Tier-0 KVKK uyumlu karar.\n', 'utf8');
    fs.writeFileSync(mapFile, JSON.stringify({ '[TCKN_1]': '10000000146', '[IBAN_1]': 'TR33...' }), 'utf8');

    const receipt = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trace-audit', '--seal', adrFile,
      '--risk-tier', 'high-risk',
      '--hitl-approver', 'atilla.yalcin',
      '--residency', 'tier0-local',
      '--mask-map', mapFile,
      '--domain', 'DOM-D',
      '--out', recFile,
    ], { encoding: 'utf8' }));

    assert.equal(receipt.compliance.status, 'ATTESTED');
    assert.equal(receipt.compliance.eu_ai_act_risk_tier, 'high-risk');
    assert.equal(receipt.compliance.kvkk_art11_hitl_verified, true);
    assert.equal(receipt.compliance.masked_field_count, 2);
    assert.equal(receipt.compliance.zero_cloud_exfiltration, true);
    assert.ok(receipt.receipt_sha256 && receipt.receipt_sha256.length === 64);

    // Verify receipt passes
    const verOk = JSON.parse(execFileSync(process.execPath, [
      CLI, 'trace-audit', '--verify-receipt', recFile,
    ], { encoding: 'utf8' }));
    assert.equal(verOk.valid, true);
    assert.equal(verOk.artifact_hash_valid, true);

    // Mutate ADR artifact -> verify-receipt must fail with exit code 2
    fs.writeFileSync(adrFile, '# ADR-0500\nUNAPPROVED EDIT\n', 'utf8');
    const verBad = spawnSync(process.execPath, [CLI, 'trace-audit', '--verify-receipt', recFile], { encoding: 'utf8' });
    assert.equal(verBad.status, 2);
    const verBadJson = JSON.parse(verBad.stdout);
    assert.equal(verBadJson.valid, false);
    assert.equal(verBadJson.artifact_hash_valid, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v500.0.0 Pillar 3 & 4: 4-Track Behavioral Eval Suite, 8-Tool Enterprise MCP Server & A2A Compliance Metadata', async () => {
  const evalSelf = execFileSync(process.execPath, [CLI, 'eval', '--self-test'], { encoding: 'utf8' });
  assert.match(evalSelf, /4-track v500 behavioral evals/);

  const suitePath = path.join(PKG_ROOT, 'examples', 'evals', 'v500-behavioral-eval.jsonl');
  const lines = fs.readFileSync(suitePath, 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  assert.equal(lines.length, 8);
  const tracks = new Set(lines.map((c) => c.track));
  for (const t of ['state_supersession', 'injection_resistance', 'context_rot', 'collaboration_tco']) {
    assert.ok(tracks.has(t), `Missing behavioral track: ${t}`);
  }

  // MCP Server exposes all 8 enterprise tools including aios_trust_verify_chain & aios_compliance_seal
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v500-mcp-'));
  try {
    const sampleDoc = path.join(tmpDir, 'decision.md');
    fs.writeFileSync(sampleDoc, '# Enterprise Decision\n', 'utf8');

    const listRes = await handleJsonRpcRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { pkgRoot: PKG_ROOT });
    assert.equal(listRes.result.tools.length, 8);

    const sealRes = await handleJsonRpcRequest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'aios_compliance_seal',
        arguments: { filePath: sampleDoc, riskTier: 'high-risk', hitlApprover: 'atilla.yalcin', domain: 'DOM-E' },
      },
    }, { pkgRoot: PKG_ROOT });
    assert.equal(sealRes.result.isError, false);
    assert.equal(sealRes.result.structuredContent.compliance.status, 'ATTESTED');

    const chainRes = await handleJsonRpcRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'aios_trust_verify_chain',
        arguments: { telemetryPath: path.join(tmpDir, 'empty.jsonl') },
      },
    }, { pkgRoot: PKG_ROOT });
    assert.equal(chainRes.result.structuredContent.valid, true);

    const cards = getA2AAgentCard(PKG_ROOT);
    assert.equal(cards.security.hashChainedTelemetry, true);
    assert.deepEqual(cards.security.complianceFrameworks, ['EU-AI-Act-2024/1689', 'KVKK-Art-11']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
