import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bin', 'cli.mjs');

test('CLI version prints v322.0.0', () => {
  const out = execFileSync(process.execPath, [CLI, 'version'], { encoding: 'utf8' });
  assert.match(out, /322\.0\.0/);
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
    assert.match(checkOut, /Verified all 44 managed items/);

    const doctorOut = execFileSync(process.execPath, [CLI, 'doctor', '--offline', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(doctorOut, /ATILLAYALCIN_AI_OS v322\.0\.0 Diagnostics/);
    assert.match(doctorOut, /Critic Pin/);
    assert.match(doctorOut, /Ollama\s+: skipped \(--offline\)/);

    const uninstallOut = execFileSync(process.execPath, [CLI, 'uninstall', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(uninstallOut, /Removed 44 ATILLAYALCIN_AI_OS items/);
    assert.ok(!fs.existsSync(path.join(tmpDir, 'agents', 'orchestrator.md')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
