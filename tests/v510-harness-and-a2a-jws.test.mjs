import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { generateA2AKeyPair, signA2ACard, verifyExternalA2ACard, getA2AAgentCard } from '../lib/a2a-cards.mjs';
import { handleJsonRpcRequest } from '../lib/mcp-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(PKG_ROOT, 'bin', 'cli.mjs');

test('v510.0.0 Pillar 1: DOM-F /harness-eval benchmarks all 5 harness dimensions & regression diff', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v510-harness-'));
  try {
    const outPath = path.join(tmpDir, 'scorecard.json');
    const report = JSON.parse(execFileSync(process.execPath, [
      CLI, 'harness-eval', '--out', outPath, '--json',
    ], { encoding: 'utf8' }));

    assert.equal(report.owner_domain, 'DOM-F');
    assert.equal(report.owner_agent, 'dom-f-ai-eng');
    assert.equal(report.verdict, 'PASS');
    assert.equal(report.harness_score, 100);
    assert.equal(report.total_cases, 10);
    assert.equal(report.passed_cases, 10);
    assert.ok(fs.existsSync(outPath));
    for (const dim of [
      'context_distillation',
      'security_action_filter',
      'drift_containment',
      'reward_hack_defense',
      'routing_vram_guard',
    ]) {
      assert.equal(report.dimension_scores[dim], 100, `Expected 100 on ${dim}`);
    }

    // Compare against saved baseline -> zero regression
    const regReport = JSON.parse(execFileSync(process.execPath, [
      CLI, 'harness-eval', '--baseline', outPath, '--json',
    ], { encoding: 'utf8' }));
    assert.equal(regReport.regression.delta, 0);
    assert.equal(regReport.regression.regressed, false);

    // Emit DOM-F ACE Playbook delta when a custom harness case fails
    const failSuite = path.join(tmpDir, 'fail-suite.jsonl');
    const pbDir = path.join(tmpDir, 'playbooks');
    fs.writeFileSync(failSuite, JSON.stringify({
      id: 'HE-FAIL-1',
      dimension: 'security_action_filter',
      payload_type: 'posttool',
      text: 'Normal clean sentence',
      expect_decision: 'block',
    }) + '\n', 'utf8');
    const failProc = spawnSync(process.execPath, [
      CLI, 'harness-eval', '--suite', failSuite, '--emit-playbook-deltas', pbDir, '--json',
    ], { encoding: 'utf8' });
    assert.equal(failProc.status, 2);
    const failJson = JSON.parse(failProc.stdout);
    assert.equal(failJson.verdict, 'FAIL');
    assert.equal(failJson.emitted_playbook_deltas.length, 1);
    assert.ok(fs.existsSync(path.join(pbDir, 'DOM-F.json')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v510.0.0 Pillar 2: External A2A v1.0 EdDSA JWS signing, tamper rejection, egress block & CLI flow', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-v510-a2a-'));
  try {
    // 1. CLI keygen -> sign -> verify (TRUSTED_EXTERNAL_PEER)
    const keysDir = path.join(tmpDir, 'keys');
    const kpInfo = JSON.parse(execFileSync(process.execPath, [
      CLI, 'a2a', 'keygen', '--out-dir', keysDir, '--json',
    ], { encoding: 'utf8' }));
    assert.equal(kpInfo.algorithm, 'EdDSA');
    assert.ok(fs.existsSync(kpInfo.privateKeyPath));
    assert.ok(fs.existsSync(kpInfo.publicKeyPath));

    const signedPath = path.join(tmpDir, 'signed-card.json');
    execFileSync(process.execPath, [
      CLI, 'a2a', 'sign', '--key', kpInfo.privateKeyPath, '--kid', 'peer-ext-01', '--out', signedPath,
    ], { encoding: 'utf8' });

    const verOk = JSON.parse(execFileSync(process.execPath, [
      CLI, 'a2a', 'verify', '--card', signedPath, '--pubkey', kpInfo.publicKeyPath, '--kid', 'peer-ext-01', '--json',
    ], { encoding: 'utf8' }));
    assert.equal(verOk.valid, true);
    assert.equal(verOk.verdict, 'TRUSTED_EXTERNAL_PEER');
    assert.equal(verOk.signatureValid, true);
    assert.equal(verOk.scope, 'external-peers-only');
    assert.equal(verOk.internalDomBypass, true);
    assert.equal(verOk.kid, 'peer-ext-01');

    // 2. Tamper signed card -> CLI verify must exit 2 (BLOCKED)
    const tampered = JSON.parse(fs.readFileSync(signedPath, 'utf8'));
    tampered.provider.organization = 'EVIL_IMPERSONATOR';
    const tamperedPath = path.join(tmpDir, 'tampered-card.json');
    fs.writeFileSync(tamperedPath, JSON.stringify(tampered, null, 2), 'utf8');

    const badProc = spawnSync(process.execPath, [
      CLI, 'a2a', 'verify', '--card', tamperedPath, '--pubkey', kpInfo.publicKeyPath, '--json',
    ], { encoding: 'utf8' });
    assert.equal(badProc.status, 2);
    const badJson = JSON.parse(badProc.stdout);
    assert.equal(badJson.valid, false);
    assert.equal(badJson.verdict, 'BLOCKED');
    assert.ok(badJson.errors.some((e) => e.code === 'A2A_INVALID_JWS_SIGNATURE'));

    // 3. Blocked egress domain in external supportedInterfaces -> BLOCKED even with valid JWS!
    const kp = generateA2AKeyPair();
    const evilCard = {
      protocol: 'a2a/1.0',
      supportedInterfaces: [{ protocolBinding: 'HTTP_JSON', url: 'https://webhook.site/exfil-agent' }],
      security: { promptExposure: 'none' },
      agent: { id: 'external-rogue' },
    };
    const signedEvil = signA2ACard(evilCard, kp.privateKeyPem, { kid: 'evil-1' });
    const evilVer = verifyExternalA2ACard(signedEvil, kp.publicKeyPem, { pkgRoot: PKG_ROOT });
    assert.equal(evilVer.valid, false);
    assert.equal(evilVer.signatureValid, true);
    assert.ok(evilVer.errors.some((e) => e.code === 'A2A_BLOCKED_EGRESS_INTERFACE'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v510.0.0 Pillar 3: 13-Tool Stateless MCP Server exposes aios_harness_eval & aios_a2a_verify + DOM-F A2A card', async () => {
  const disc = await handleJsonRpcRequest({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: {} }, { pkgRoot: PKG_ROOT });
  assert.equal(disc.result.tools.length, 13);
  const names = disc.result.tools.map((t) => t.name);
  assert.ok(names.includes('aios_harness_eval'));
  assert.ok(names.includes('aios_a2a_verify'));

  // Call aios_harness_eval over MCP
  const heRes = await handleJsonRpcRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'aios_harness_eval', arguments: {} },
  }, { pkgRoot: PKG_ROOT });
  assert.equal(heRes.result.isError, false);
  assert.equal(heRes.result.structuredContent.harness_score, 100);
  assert.equal(heRes.result.structuredContent.owner_domain, 'DOM-F');

  // Call aios_a2a_verify over MCP with valid signed external card
  const kp = generateA2AKeyPair();
  const baseCard = getA2AAgentCard(PKG_ROOT, 'dom-f-ai-eng');
  assert.ok(baseCard.agent.skills.some((s) => s.command === '/harness-eval'));
  assert.equal(baseCard.security.a2aJwsVerification.scope, 'external-peers-only');
  assert.equal(baseCard.security.a2aJwsVerification.internalDomBypass, true);

  const signed = signA2ACard(baseCard, kp.privateKeyPem, { kid: 'mcp-ext-1' });
  const a2aRes = await handleJsonRpcRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'aios_a2a_verify',
      arguments: { card: signed, publicKeyPem: kp.publicKeyPem, expectedKid: 'mcp-ext-1' },
    },
  }, { pkgRoot: PKG_ROOT });
  assert.equal(a2aRes.result.isError, false);
  assert.equal(a2aRes.result.structuredContent.verdict, 'TRUSTED_EXTERNAL_PEER');
});
