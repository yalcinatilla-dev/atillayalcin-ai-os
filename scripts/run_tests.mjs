#!/usr/bin/env node
/**
 * ATILLAYALCIN_AI_OS — Cross-OS & Cross-Node (18/20/22/24/26) zero-dependency test runner.
 * Avoids shell glob issues on Windows cmd.exe and Node 22's breaking change on bare directory
 * arguments (`node --test tests`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testsDir = path.resolve(__dirname, '..', 'tests');
const files = fs
  .readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.mjs'))
  .sort()
  .map((f) => path.join(testsDir, f));

if (files.length === 0) {
  console.error('[FAIL] No *.test.mjs files found in tests/');
  process.exit(1);
}

const res = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(res.status ?? 1);
