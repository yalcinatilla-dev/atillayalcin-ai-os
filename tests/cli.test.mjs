import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bin', 'cli.mjs');

test('CLI version prints v321.0.0', () => {
  const out = execFileSync(process.execPath, [CLI, 'version'], { encoding: 'utf8' });
  assert.match(out, /321\.0\.0/);
});

test('CLI install (--copy), check, doctor, and uninstall lifecycle', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-test-'));
  try {
    const installOut = execFileSync(process.execPath, [CLI, 'install', '--copy', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(installOut, /installed \(copy\)/);
    assert.ok(fs.existsSync(path.join(tmpDir, 'agents', 'orchestrator.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'agents', 'critic.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'commands', 'memory-compact.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'team.yaml')));

    const checkOut = execFileSync(process.execPath, [CLI, 'check', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(checkOut, /Verified all 43 managed items/);

    const doctorOut = execFileSync(process.execPath, [CLI, 'doctor', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(doctorOut, /ATILLAYALCIN_AI_OS v321\.0\.0 Diagnostics/);

    const uninstallOut = execFileSync(process.execPath, [CLI, 'uninstall', '--target', tmpDir], { encoding: 'utf8' });
    assert.match(uninstallOut, /Removed 43 ATILLAYALCIN_AI_OS items/);
    assert.ok(!fs.existsSync(path.join(tmpDir, 'agents', 'orchestrator.md')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
