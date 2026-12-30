import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bin', 'cli.mjs');

const PKG_VERSION = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'package.json'), 'utf8')).version;

test('CLI version matches package.json version', () => {
  const out = execFileSync(process.execPath, [CLI, 'version'], { encoding: 'utf8' });
  assert.ok(out.includes(`v${PKG_VERSION}`), `Expected v${PKG_VERSION}, got ${out}`);
});

test('CLI install (--copy), check, doctor (--offline), and uninstall lifecycle', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-test-'));
  try {
    const installOut = execFileSync(process.execPath, [CLI, 'install', '--copy', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(installOut, /installed \(copy\)/);
    assert.ok(fs.existsSync(path.join(tmpDir, 'agents', 'orchestrator.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'agents', 'critic.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'commands', 'full-audit.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'commands', 'kb-search.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'commands', 'memory-compact.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'team.yaml')));

    const checkOut = execFileSync(process.execPath, [CLI, 'check', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(checkOut, /Verified all 50 managed items/);

    const doctorOut = execFileSync(process.execPath, [CLI, 'doctor', '--offline', '--target', tmpDir], { encoding: 'utf8' });
    assert.ok(doctorOut.includes(`ATILLAYALCIN_AI_OS v${PKG_VERSION} Diagnostics`), doctorOut);
    assert.match(doctorOut, /Critic Pin/);
    assert.match(doctorOut, /KnowledgePool/);
    assert.match(doctorOut, /Ollama\s+: skipped \(--offline\)/);

    const uninstallOut = execFileSync(process.execPath, [CLI, 'uninstall', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(uninstallOut, /Removed 50 ATILLAYALCIN_AI_OS items/);
    assert.ok(!fs.existsSync(path.join(tmpDir, 'agents', 'orchestrator.md')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI init-ollama configures Thinking limits, preserves MCP servers, and pins critic', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-ollama-'));
  try {
    execFileSync(process.execPath, [CLI, 'install', '--copy', '--target', tmpDir], { encoding: 'utf8' });

    const cfgPath = path.join(tmpDir, 'opencode.json');
    fs.writeFileSync(cfgPath, JSON.stringify({
      mcp: { demo: { type: 'local', command: ['echo', 'ok'] } },
      provider: { ollama: { models: { 'qwen3.5:9b': { name: 'Custom Qwen' } } } },
    }, null, 2), 'utf8');

    const initOut = execFileSync(
      process.execPath,
      [CLI, 'init-ollama', '--pin-critic', '--target', tmpDir],
      { encoding: 'utf8' }
    );
    assert.match(initOut, /Configured Ollama Thinking limits \(context=32768, output=16384\)/);
    assert.match(initOut, /Pinned .*critic\.md to ollama\/gemma4:12b/);
    assert.ok(fs.existsSync(`${cfgPath}.bak`));

    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    assert.equal(cfg.default_agent, 'orchestrator');
    assert.equal(cfg.mcp.demo.type, 'local');
    assert.equal(cfg.provider.ollama.models['qwen3.5:9b'].name, 'Custom Qwen');
    assert.equal(cfg.provider.ollama.models['qwen3.5:9b'].limit.context, 32768);
    assert.equal(cfg.provider.ollama.models['qwen3.5:9b'].limit.output, 16384);
    assert.equal(cfg.provider.ollama.models['gemma4:12b'].limit.output, 16384);

    const doctorOut = execFileSync(process.execPath, [CLI, 'doctor', '--offline', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(doctorOut, /Thinking Cap\s+: \[OK\]/);
    assert.match(doctorOut, /Critic Pin\s+: \[OK\] pinned to ollama\/gemma4:12b/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI eval --self-test and trace-audit --self-test pass offline', () => {
  const evalOut = execFileSync(process.execPath, [CLI, 'eval', '--self-test'], { encoding: 'utf8' });
  assert.match(evalOut, /eval_runner\.py self-test passed/);

  const traceOut = execFileSync(process.execPath, [CLI, 'trace-audit', '--self-test'], { encoding: 'utf8' });
  assert.match(traceOut, /trace_audit\.py self-test passed/);
});

test('CLI mask and unmask roundtrip restores Turkish KVKK PII locally', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-kvkk-'));
  try {
    const samplePath = path.join(tmpDir, 'teklif.txt');
    const original = 'Tedarikci: Anadolu Veri Bilisim A.S. VKN: 1234567890 IBAN: TR33 0006 1005 1978 6457 8413 26 TCKN: 10000000146 SKU: 12345678901 E-posta: test@anadolu.com.tr';
    fs.writeFileSync(samplePath, original, 'utf8');

    const maskOut = execFileSync(process.execPath, [CLI, 'mask', samplePath], { encoding: 'utf8' });
    assert.match(maskOut, /KVKK Maskeleme tamamlandi/);

    const maskedPath = `${samplePath}.masked.txt`;
    const mapPath = `${samplePath}.kvkk-map.json`;
    const maskedContent = fs.readFileSync(maskedPath, 'utf8');
    assert.doesNotMatch(maskedContent, /10000000146/);
    assert.match(maskedContent, /12345678901/); // Non-checksum 11-digit SKU must remain intact
    assert.doesNotMatch(maskedContent, /TR33 0006/);
    assert.match(maskedContent, /\[IBAN_1\]/);
    assert.match(maskedContent, /\[TCKN_1\]/);

    const unmaskOut = execFileSync(process.execPath, [CLI, 'unmask', maskedPath, '--map', mapPath], { encoding: 'utf8' });
    assert.match(unmaskOut, /Desifre tamamlandi/);
    const restored = fs.readFileSync(`${maskedPath}.unmasked.txt`, 'utf8');
    assert.equal(restored, original);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI shred --mask generates deterministic TCO redline report with ADR seal', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-shred-'));
  try {
    const rfpPath = path.join(tmpDir, 'ihale.txt');
    fs.writeFileSync(
      rfpPath,
      'Tedarikci: Bulut Sistemleri A.S. IBAN: TR33 0006 1005 1978 6457 8413 26\n' +
      'Yillik $320,000, yillik %15 artis, 90 gun once bildirilmezse otomatik yenileme, 2.5x asim carpan ve ozel format egress cikis ucreti.',
      'utf8'
    );
    const out = execFileSync(process.execPath, [CLI, 'shred', rfpPath, '--mask'], { encoding: 'utf8' });
    assert.match(out, /Shred Tamamlandi/);
    assert.match(out, /ADR Muhru\s*:\s*adr-[a-f0-9]{16}/);

    const report = fs.readFileSync(`${rfpPath}.redline.md`, 'utf8');
    assert.match(report, /T02-AUTORENEW/);
    assert.match(report, /T03-LOCKIN/);
    assert.match(report, /KVKK Maskeleme/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
