import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  RULE_FILENAME,
  installAntigravity,
  checkAntigravity,
  uninstallAntigravity,
} from '../lib/antigravity-bridge.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(PKG_ROOT, 'bin', 'cli.mjs');

test('Antigravity bridge installs, verifies, preserves user files, and cleanly uninstalls', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-agy-test-'));
  try {
    // Pre-existing user rule and skill must remain untouched
    const userRuleDir = path.join(tmpDir, 'rules');
    const userSkillDir = path.join(tmpDir, 'skills', 'threejs-cinematic-scenes');
    fs.mkdirSync(userRuleDir, { recursive: true });
    fs.mkdirSync(userSkillDir, { recursive: true });
    const userRulePath = path.join(userRuleDir, 'my-custom-rule.md');
    const userSkillMd = path.join(userSkillDir, 'SKILL.md');
    fs.writeFileSync(userRulePath, '# User Rule\n', 'utf8');
    fs.writeFileSync(userSkillMd, '---\nname: threejs-cinematic-scenes\n---\n', 'utf8');

    const installed = installAntigravity(PKG_ROOT, { target: tmpDir, version: '510.0.0' });
    assert.equal(installed.coreSkillCount, 10);
    assert.equal(installed.commandSkillCount, 31);
    assert.equal(installed.totalItems, 42);

    const ruleText = fs.readFileSync(path.join(tmpDir, 'rules', RULE_FILENAME), 'utf8');
    assert.match(ruleText, /name: aios-sovereign-kernel/);
    assert.match(ruleText, /Zero-Trust S04/);
    assert.match(ruleText, /kb search/);

    const kbSkillPath = path.join(tmpDir, 'skills', 'aios-kb-search', 'SKILL.md');
    assert.ok(fs.existsSync(kbSkillPath));
    const kbSkillText = fs.readFileSync(kbSkillPath, 'utf8');
    assert.match(kbSkillText, /name: aios-kb-search/);

    const runStateCopy = path.join(tmpDir, 'skills', 'aios-memory-adr', 'run_state.py');
    assert.ok(fs.existsSync(runStateCopy));

    const checkRes = checkAntigravity(PKG_ROOT, { target: tmpDir });
    assert.equal(checkRes.ok, true);
    assert.equal(checkRes.expected, 42);

    const removed = uninstallAntigravity(PKG_ROOT, { target: tmpDir });
    assert.equal(removed.removed, 42);
    assert.ok(!fs.existsSync(path.join(tmpDir, 'rules', RULE_FILENAME)));
    assert.ok(!fs.existsSync(kbSkillPath));

    // User's own files are completely preserved
    assert.ok(fs.existsSync(userRulePath));
    assert.ok(fs.existsSync(userSkillMd));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI install-antigravity, check-antigravity, and uninstall-antigravity work with --workspace', () => {
  const wsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-agy-ws-'));
  try {
    const instOut = execFileSync(
      process.execPath,
      [CLI, 'install-antigravity', '--workspace', wsDir],
      { encoding: 'utf8' }
    );
    assert.match(instOut, /Antigravity \(workspace\)/);
    assert.ok(fs.existsSync(path.join(wsDir, '.agents', 'rules', RULE_FILENAME)));
    assert.ok(fs.existsSync(path.join(wsDir, '.agents', 'skills', 'aios-full-audit', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(wsDir, '.agents', 'skills', 'aios-kb-search', 'SKILL.md')));

    const checkOut = execFileSync(
      process.execPath,
      [CLI, 'check-antigravity', '--workspace', wsDir],
      { encoding: 'utf8' }
    );
    assert.match(checkOut, /Verified all 42 Antigravity items/);

    const uninstOut = execFileSync(
      process.execPath,
      [CLI, 'uninstall-antigravity', '--workspace', wsDir],
      { encoding: 'utf8' }
    );
    assert.match(uninstOut, /Removed 42 Antigravity items/);
  } finally {
    fs.rmSync(wsDir, { recursive: true, force: true });
  }
});
