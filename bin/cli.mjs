#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, '..');
const VERSION = '321.0.0';

const args = process.argv.slice(2);
const cmd = args[0] || 'help';

function getFlagValue(name) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

const customTarget = getFlagValue('--target');
const forceSymlink = args.includes('--symlink');
const forceCopy = args.includes('--copy');
const useCopy = forceCopy || (!forceSymlink && process.platform === 'win32');

const TARGET_DIR = customTarget
  ? path.resolve(customTarget)
  : path.join(os.homedir(), '.config', 'opencode');

function listManagedItems() {
  const items = [];
  for (const sub of ['agents', 'commands']) {
    const dir = path.join(PKG_ROOT, sub);
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.md')) {
        items.push({ type: 'file', rel: path.join(sub, f) });
      }
    }
  }
  const skillsDir = path.join(PKG_ROOT, 'skills');
  for (const d of fs.readdirSync(skillsDir)) {
    const full = path.join(skillsDir, d);
    if (fs.statSync(full).isDirectory()) {
      items.push({ type: 'dir', rel: path.join('skills', d) });
    }
  }
  items.push({ type: 'file', rel: 'team.yaml' });
  items.push({ type: 'file', rel: path.join('team', 'AGENTS.md') });
  return items;
}

function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

function removeIfExists(p) {
  if (fs.existsSync(p) || fs.lstatSync(p, { throwIfNoEntry: false })) {
    fs.rmSync(p, { recursive: true, force: true });
  }
}

function install() {
  const items = listManagedItems();
  fs.mkdirSync(TARGET_DIR, { recursive: true });

  for (const item of items) {
    const src = path.join(PKG_ROOT, item.rel);
    const dst = path.join(TARGET_DIR, item.rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    removeIfExists(dst);
    if (useCopy) {
      copyRecursive(src, dst);
    } else {
      fs.symlinkSync(src, dst, item.type === 'dir' ? 'dir' : 'file');
    }
  }

  const modeLabel = useCopy ? 'copy' : 'symlink';
  console.log(`[OK] ATILLAYALCIN_AI_OS v${VERSION} installed (${modeLabel}) into ${TARGET_DIR} (${items.length} items).`);
  console.log('');
  console.log(`Recommended snippet for ${path.join(TARGET_DIR, 'opencode.json')} (not modified automatically):`);
  console.log('  { "default_agent": "orchestrator" }');
  console.log('');
  console.log('Restart OpenCode Desktop / CLI to load all 10 agents and 21 slash commands.');
}

function check() {
  const items = listManagedItems();
  let missing = 0;
  for (const item of items) {
    const dst = path.join(TARGET_DIR, item.rel);
    if (!fs.existsSync(dst)) {
      console.error(`[MISSING] ${dst}`);
      missing++;
    }
  }
  if (missing > 0) {
    console.error(`[FAIL] ${missing} of ${items.length} managed items are missing in ${TARGET_DIR}.`);
    process.exit(1);
  }
  console.log(`[OK] Verified all ${items.length} managed items in ${TARGET_DIR}.`);
}

function uninstall() {
  const items = listManagedItems();
  let removed = 0;
  for (const item of items) {
    const dst = path.join(TARGET_DIR, item.rel);
    if (fs.existsSync(dst) || fs.lstatSync(dst, { throwIfNoEntry: false })) {
      removeIfExists(dst);
      removed++;
    }
  }
  console.log(`[OK] Removed ${removed} ATILLAYALCIN_AI_OS items from ${TARGET_DIR} (opencode.json untouched).`);
}

function doctor() {
  console.log(`ATILLAYALCIN_AI_OS v${VERSION} Diagnostics`);
  console.log(`  Platform   : ${process.platform} (${os.arch()})`);
  console.log(`  Node.js    : ${process.version}`);
  console.log(`  Target Dir : ${TARGET_DIR}`);
  const cfg = path.join(TARGET_DIR, 'opencode.json');
  if (fs.existsSync(cfg)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cfg, 'utf8'));
      console.log(`  opencode.json : found (default_agent=${parsed.default_agent || 'not set'}, model=${parsed.model || 'not set'})`);
    } catch {
      console.log('  opencode.json : found (WARNING: invalid JSON)');
    }
  } else {
    console.log('  opencode.json : not found (see examples/opencode.ollama.json)');
  }
  check();
}

function help() {
  console.log(`ATILLAYALCIN_AI_OS v${VERSION} — OpenCode 2.x Multi-Agent CLI

Usage:
  npx atillayalcin-ai-os <command> [options]

Commands:
  install     Install 10 agents, 10 skills, 21 commands, team.yaml, and team/AGENTS.md
  check       Verify all managed files in your OpenCode config directory
  doctor      Inspect platform, opencode.json, and installed files
  uninstall   Remove ATILLAYALCIN_AI_OS managed files (keeps opencode.json)
  version     Print version

Options:
  --copy            Copy files instead of symlinking (default on Windows)
  --symlink         Force symlinks (default on macOS/Linux)
  --target <path>   Custom OpenCode config directory (default: ~/.config/opencode)
`);
}

switch (cmd) {
  case 'install': install(); break;
  case 'check': check(); break;
  case 'uninstall': uninstall(); break;
  case 'doctor': doctor(); break;
  case 'version':
  case '-v':
  case '--version':
    console.log(`atillayalcin-ai-os v${VERSION}`);
    break;
  default:
    help();
}
