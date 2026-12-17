import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bin', 'cli.mjs');

test('CLI version prints v324.0.1', () => {
  const out = execFileSync(process.execPath, [CLI, 'version'], { encoding: 'utf8' });
  assert.match(out, /324\.0\.1/);
});

test('CLI install (--copy), check, doctor (--offline), and uninstall lifecycle', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-test-'));
  try {
    const installOut = execFileSync(process.execPath, [CLI, 'install', '--copy', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(installOut, /installed \(copy\)/);
    assert.ok(fs.existsSync(path.join(tmpDir, 'agents', 'orchestrator.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'agents', 'critic.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'commands', 'full-audit.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'commands', 'memory-compact.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'team.yaml')));

    const checkOut = execFileSync(process.execPath, [CLI, 'check', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(checkOut, /Verified all 49 managed items/);

    const doctorOut = execFileSync(process.execPath, [CLI, 'doctor', '--offline', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(doctorOut, /ATILLAYALCIN_AI_OS v324\.0\.1 Diagnostics/);
    assert.match(doctorOut, /Critic Pin/);
    assert.match(doctorOut, /Ollama\s+: skipped \(--offline\)/);

    const uninstallOut = execFileSync(process.execPath, [CLI, 'uninstall', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(uninstallOut, /Removed 49 ATILLAYALCIN_AI_OS items/);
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
