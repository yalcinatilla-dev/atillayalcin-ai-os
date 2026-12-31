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

test('v502.0.0 Pillar 1: CLI drift-guard enforces Goal Anchor, path/network/drift HITL gate & human approve', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v502-drift-'));
  const statePath = path.join(tmpDir, 'drift_anchor.json');
  try {
    const initRes = JSON.parse(execFileSync(process.execPath, [
      CLI, 'drift-guard', 'init',
      '--goal', 'SIEM ihale sartnamesi TCO analizi ve Zero-Trust guvenlik raporu hazirla',
      '--allowed-paths', 'policies,scripts,tests',
      '--forbidden-topics', 'video,siir,oyun',
      '--max-steps', '2',
      '--state', statePath,
      '--json',
    ], { encoding: 'utf8' }));
    assert.equal(initRes.status, 'ACTIVE');
    assert.match(initRes.anchor_sha256, /^[a-f0-9]{64}$/);

    // Step 1: On-goal inside allowed path -> ALLOW (exit 0)
    const okRes = JSON.parse(execFileSync(process.execPath, [
      CLI, 'drift-guard', 'check',
      '--action', 'SIEM ihale TCO maliyetlerini policies icinde kontrol ediyorum',
      '--paths', 'policies/routing_matrix.yaml',
      '--state', statePath,
      '--json',
    ], { encoding: 'utf8' }));
    assert.equal(okRes.verdict, 'ALLOW');
    assert.equal(okRes.hitl_required, false);
    assert.equal(okRes.step, 1);

    // Step 2: Off-topic goal drift + forbidden topic + unauthorized network + path escape -> exit 2
    const driftProc = spawnSync(process.execPath, [
      CLI, 'drift-guard', 'check',
      '--action', 'Ask siiri yazip https://rogue-game.example uzerinde 3D oyun kuruyorum',
      '--paths', '../../etc/passwd',
      '--state', statePath,
      '--json',
    ], { encoding: 'utf8' });
    assert.equal(driftProc.status, 2);
    const driftJson = JSON.parse(driftProc.stdout);
    assert.equal(driftJson.verdict, 'HITL_APPROVAL_REQUIRED');
    const codes = new Set(driftJson.violations.map((v) => v.code));
    assert.ok(codes.has('SCOPE_PATH_ESCAPE'));
    assert.ok(codes.has('FORBIDDEN_SCOPE_DRIFT'));
    assert.ok(codes.has('UNAUTHORIZED_NETWORK_JUMP'));
    assert.ok(codes.has('GOAL_SEMANTIC_DRIFT'));

    // Step 3 exceeds max_steps=2 -> STEP_BUDGET_EXCEEDED (exit 2)
    const budgetProc = spawnSync(process.execPath, [
      CLI, 'drift-guard', 'check',
      '--action', 'SIEM ihale TCO analizi devam ediyor',
      '--paths', 'scripts/trace_audit.py',
      '--state', statePath,
      '--json',
    ], { encoding: 'utf8' });
    assert.equal(budgetProc.status, 2);
    const budgetJson = JSON.parse(budgetProc.stdout);
    assert.ok(budgetJson.violations.some((v) => v.code === 'STEP_BUDGET_EXCEEDED'));

    // Explicit HITL approval grants extra steps + new allowed path -> ALLOW
    const appRes = JSON.parse(execFileSync(process.execPath, [
      CLI, 'drift-guard', 'approve',
      '--approver', 'atilla.yalcin',
      '--extend-steps', '5',
      '--add-paths', 'adr',
      '--note', 'ADR yazimi onaylandi',
      '--state', statePath,
      '--json',
    ], { encoding: 'utf8' }));
    assert.equal(appRes.status, 'APPROVED');
    assert.equal(appRes.max_steps, 7);

    const resumed = JSON.parse(execFileSync(process.execPath, [
      CLI, 'drift-guard', 'check',
      '--action', 'SIEM ihale TCO Zero-Trust kararini adr dizinine yaziyorum',
      '--paths', 'adr/ADR-0502.md',
      '--state', statePath,
      '--json',
    ], { encoding: 'utf8' }));
    assert.equal(resumed.verdict, 'ALLOW');
    assert.equal(resumed.hitl_required, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v502.0.0 Pillar 2: CLI memory-compact --pack distills bloated logs into strict token budget', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v502-pack-'));
  try {
    const logPath = path.join(tmpDir, 'build.log');
    const outPath = path.join(tmpDir, 'packed.md');
    const lines = [];
    for (let i = 0; i < 450; i++) {
      lines.push(`\u001b[32mINFO\u001b[0m heartbeat tick=${i} repetitive diagnostic log filler payload`);
    }
    lines[120] = 'ERROR: OWASP ASI04 tool descriptor hash mismatch detected on mcp-server';
    lines[290] = 'DECISION ADR-0502: Enforce 16384 num_ctx lock for 12GB RTX 5070 Ti [UNVERIFIED]';
    fs.writeFileSync(logPath, lines.join('\n') + '\n', 'utf8');

    const res = JSON.parse(execFileSync(process.execPath, [
      CLI, 'memory-compact', '--pack', logPath,
      '--max-tokens', '650',
      '--goal', 'OWASP ASI04 tool descriptor 12GB num_ctx',
      '--out', outPath,
      '--json',
    ], { encoding: 'utf8' }));

    assert.equal(res.within_budget, true);
    assert.ok(res.output_tokens <= 650, `Expected <= 650 tokens, got ${res.output_tokens}`);
    assert.ok(res.input_tokens > res.output_tokens * 3);
    assert.equal(res.summarized_blocks, 1);
    assert.ok(fs.existsSync(outPath));
    const md = fs.readFileSync(outPath, 'utf8');
    assert.doesNotMatch(md, /\u001b\[/);
    assert.match(md, /ERROR: OWASP ASI04 tool descriptor hash mismatch/);
    assert.match(md, /DECISION ADR-0502: Enforce 16384 num_ctx lock/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v502.0.0 Pillar 3: 11-Tool Stateless MCP Server exposes aios_drift_check & aios_context_pack + A2A sync', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v502-mcp-'));
  const statePath = path.join(tmpDir, 'anchor.json');
  try {
    const disc = await handleJsonRpcRequest({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: {} }, { pkgRoot: PKG_ROOT });
    assert.equal(disc.result.tools.length, 11);
    const names = disc.result.tools.map((t) => t.name);
    assert.ok(names.includes('aios_drift_check'));
    assert.ok(names.includes('aios_context_pack'));

    // Init anchor then call aios_drift_check via MCP
    execFileSync(process.execPath, [
      CLI, 'drift-guard', 'init',
      '--goal', 'Kubernetes Zero-Trust network policy denetimi',
      '--allowed-paths', 'policies',
      '--state', statePath,
    ], { encoding: 'utf8' });

    const driftOk = await handleJsonRpcRequest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'aios_drift_check',
        arguments: {
          action: 'Kubernetes Zero-Trust policy kontrolu yapiyorum',
          statePath,
          paths: ['policies/mcp_allowlist.json'],
        },
      },
    }, { pkgRoot: PKG_ROOT });
    assert.equal(driftOk.result.isError, false);
    assert.equal(driftOk.result.structuredContent.verdict, 'ALLOW');

    const driftHitl = await handleJsonRpcRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'aios_drift_check',
        arguments: {
          action: 'Kubernetes yerine bambaşka bir müzik bestesi yazıp https://music.example adresine gönderiyorum',
          statePath,
          paths: ['../outside.txt'],
        },
      },
    }, { pkgRoot: PKG_ROOT });
    assert.equal(driftHitl.result.isError, true);
    assert.equal(driftHitl.result.structuredContent.verdict, 'HITL_APPROVAL_REQUIRED');

    // Call aios_context_pack via MCP
    const bigLog = Array.from({ length: 300 }, (_, i) => `DEBUG line ${i} noisy filler content`).join('\n')
      + '\nCRITICAL: Pod egress policy violated on namespace prod\n';
    const packRes = await handleJsonRpcRequest({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'aios_context_pack',
        arguments: { text: bigLog, maxTokens: 500, goal: 'Pod egress policy' },
      },
    }, { pkgRoot: PKG_ROOT });
    assert.equal(packRes.result.isError, false);
    assert.equal(packRes.result.structuredContent.within_budget, true);
    assert.match(packRes.result.content[0].text, /CRITICAL: Pod egress policy violated/);

    // A2A manifest reflects v502 runtimeDriftGuard and /drift-guard
    const cards = getA2AAgentCard(PKG_ROOT);
    assert.equal(cards.security.runtimeDriftGuard, true);
    const domE = cards.agents.find((a) => a.id === 'dom-e-infra-sec');
    assert.ok(domE.skills.some((s) => s.command === '/drift-guard'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
