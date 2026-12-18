#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import { maskText, unmaskText } from '../lib/kvkk-masker.mjs';
import { shredFile } from '../lib/shredder.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, '..');
const VERSION = '325.0.0';

const args = process.argv.slice(2);
const cmd = args[0] || 'help';

function getFlagValue(name) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

const customTarget = getFlagValue('--target');
const forceSymlink = args.includes('--symlink');
const forceCopy = args.includes('--copy');
const offlineMode = args.includes('--offline');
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
  console.log('Next step (recommended for Ollama Thinking models + Cross-Model Critic):');
  console.log('  npx atillayalcin-ai-os init-ollama --pin-critic');
  console.log('');
  console.log('Restart OpenCode Desktop / CLI to load all 10 agents and 27 slash commands (including /full-audit).');
}

function initOllama() {
  const primaryModel = getFlagValue('--primary') || 'qwen3.5:9b';
  const criticModel = getFlagValue('--critic') || 'gemma4:12b';
  const contextLimit = Number.parseInt(getFlagValue('--context') || '32768', 10) || 32768;
  const outputLimit = Number.parseInt(getFlagValue('--output') || '16384', 10) || 16384;
  const pinCritic = args.includes('--pin-critic');

  fs.mkdirSync(TARGET_DIR, { recursive: true });
  const cfgPath = path.join(TARGET_DIR, 'opencode.json');
  let config = {};
  let backedUp = false;

  if (fs.existsSync(cfgPath)) {
    const rawBuf = fs.readFileSync(cfgPath);
    const hasBom = rawBuf.length >= 3 && rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf;
    const rawText = (hasBom ? rawBuf.subarray(3) : rawBuf).toString('utf8');
    try {
      config = JSON.parse(rawText);
    } catch (err) {
      console.error(`[FAIL] Existing ${cfgPath} is not valid JSON: ${err.message}`);
      process.exit(1);
    }
    fs.copyFileSync(cfgPath, `${cfgPath}.bak`);
    backedUp = true;
  } else {
    config.$schema = 'https://opencode.ai/config.json';
  }

  if (!config.default_agent) {
    config.default_agent = 'orchestrator';
  }
  if (!config.provider || typeof config.provider !== 'object') {
    config.provider = {};
  }
  if (!config.provider.ollama || typeof config.provider.ollama !== 'object') {
    config.provider.ollama = {
      npm: '@ai-sdk/openai-compatible',
      name: 'Ollama Local',
      options: {
        baseURL: 'http://127.0.0.1:11434/v1',
        apiKey: 'ollama',
      },
      models: {},
    };
  }
  const ollama = config.provider.ollama;
  if (!ollama.npm) ollama.npm = '@ai-sdk/openai-compatible';
  if (!ollama.name) ollama.name = 'Ollama Local';
  if (!ollama.options || typeof ollama.options !== 'object') {
    ollama.options = { baseURL: 'http://127.0.0.1:11434/v1', apiKey: 'ollama' };
  }
  if (!ollama.models || typeof ollama.models !== 'object') {
    ollama.models = {};
  }

  const ensureModel = (id, defaultLabel) => {
    if (!ollama.models[id] || typeof ollama.models[id] !== 'object') {
      ollama.models[id] = { name: defaultLabel };
    }
    if (!ollama.models[id].name) {
      ollama.models[id].name = defaultLabel;
    }
    ollama.models[id].limit = {
      context: contextLimit,
      output: outputLimit,
    };
  };

  ensureModel(primaryModel, `${primaryModel} (Primary Local)`);
  ensureModel(criticModel, `${criticModel} (Cross-Model Critic)`);

  if (!config.model) {
    config.model = `ollama/${primaryModel}`;
  }

  fs.writeFileSync(cfgPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  console.log(`[OK] Configured Ollama Thinking limits (context=${contextLimit}, output=${outputLimit}) in ${cfgPath}`);
  if (backedUp) {
    console.log(`[OK] Previous config backed up to ${cfgPath}.bak`);
  }
  console.log(`[OK] Models ready: ollama/${primaryModel}, ollama/${criticModel}`);

  if (pinCritic) {
    const criticPath = path.join(TARGET_DIR, 'agents', 'critic.md');
    if (fs.existsSync(criticPath)) {
      let criticRaw = fs.readFileSync(criticPath, 'utf8');
      const targetLine = `model: ollama/${criticModel}`;
      if (/^#\s*model:\s*.+$/m.test(criticRaw)) {
        criticRaw = criticRaw.replace(/^#\s*model:\s*.+$/m, targetLine);
      } else if (/^model:\s*.+$/m.test(criticRaw)) {
        criticRaw = criticRaw.replace(/^model:\s*.+$/m, targetLine);
      } else {
        criticRaw = criticRaw.replace(/^---\r?\n/, `---\n${targetLine}\n`);
      }
      fs.writeFileSync(criticPath, criticRaw, 'utf8');
      console.log(`[OK] Pinned ${criticPath} to ollama/${criticModel}`);
    } else {
      console.log(`[WARN] ${criticPath} not found. Run 'npx atillayalcin-ai-os install' first, then re-run with --pin-critic.`);
    }
  }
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

async function checkOllama() {
  if (offlineMode) {
    console.log('  Ollama        : skipped (--offline)');
    return;
  }
  const host = (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  try {
    const res = await fetch(`${host}/api/tags`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) {
      console.log(`  Ollama        : [WARN] HTTP ${res.status} at ${host}`);
      return;
    }
    const data = await res.json();
    const names = Array.isArray(data.models) ? data.models.map((m) => m.name || '') : [];
    const hasPrimary = names.some((n) => n.startsWith('qwen3.5:9b'));
    const hasCritic = names.some((n) => n.startsWith('gemma4:12b'));
    console.log(`  Ollama        : [OK] reachable at ${host} (${names.length} local model(s))`);
    console.log(`  Model qwen3.5 : ${hasPrimary ? '[OK] qwen3.5:9b ready' : '[WARN] not pulled (run: ollama pull qwen3.5:9b)'}`);
    console.log(`  Model gemma4  : ${hasCritic ? '[OK] gemma4:12b ready' : '[WARN] not pulled (run: ollama pull gemma4:12b)'}`);
  } catch {
    console.log(`  Ollama        : [WARN] unreachable at ${host} (start Ollama for local Zero-Trust execution)`);
  }
}

function checkCriticPin() {
  const criticPath = path.join(TARGET_DIR, 'agents', 'critic.md');
  if (!fs.existsSync(criticPath)) {
    console.log('  Critic Pin    : [WARN] agents/critic.md not installed yet');
    return;
  }
  const raw = fs.readFileSync(criticPath, 'utf8');
  const match = raw.match(/^model:\s*(.+)$/m);
  if (match) {
    console.log(`  Critic Pin    : [OK] pinned to ${match[1].trim()}`);
  } else {
    console.log('  Critic Pin    : [INFO] using default model (run `npx atillayalcin-ai-os init-ollama --pin-critic` for Cross-Model audit)');
  }
}

async function doctor() {
  console.log(`ATILLAYALCIN_AI_OS v${VERSION} Diagnostics`);
  console.log(`  Platform      : ${process.platform} (${os.arch()})`);
  console.log(`  Node.js       : ${process.version}`);
  console.log(`  Target Dir    : ${TARGET_DIR}`);

  const cfg = path.join(TARGET_DIR, 'opencode.json');
  if (fs.existsSync(cfg)) {
    const buf = fs.readFileSync(cfg);
    const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    if (hasBom) {
      console.log('  opencode.json : [WARN] UTF-8 BOM detected (run: npx atillayalcin-ai-os init-ollama)');
    } else {
      try {
        const parsed = JSON.parse(buf.toString('utf8'));
        const mcpCount = parsed.mcp && typeof parsed.mcp === 'object'
          ? Object.keys(parsed.mcp.servers && typeof parsed.mcp.servers === 'object' ? parsed.mcp.servers : parsed.mcp).length
          : 0;
        console.log(`  opencode.json : [OK] valid UTF-8 JSON (default_agent=${parsed.default_agent || 'not set'}, model=${parsed.model || 'not set'}, mcp=${mcpCount})`);

        const ollamaModels = parsed.provider && parsed.provider.ollama && parsed.provider.ollama.models
          ? Object.entries(parsed.provider.ollama.models)
          : [];
        const missingLimits = ollamaModels
          .filter(([, m]) => !m || !m.limit || !m.limit.output || m.limit.output < 8192)
          .map(([id]) => id);
        if (ollamaModels.length > 0 && missingLimits.length > 0) {
          console.log(`  Thinking Cap  : [WARN] output limit missing/low on ${missingLimits.join(', ')} (run: npx atillayalcin-ai-os init-ollama)`);
        } else if (ollamaModels.length > 0) {
          console.log(`  Thinking Cap  : [OK] explicit context/output limits set on ${ollamaModels.length} Ollama model(s)`);
        }
      } catch {
        console.log('  opencode.json : [WARN] invalid JSON syntax');
      }
    }
  } else {
    console.log('  opencode.json : [INFO] not found (run: npx atillayalcin-ai-os init-ollama)');
  }

  checkCriticPin();
  await checkOllama();
  check();
}

function help() {
  console.log(`ATILLAYALCIN_AI_OS v${VERSION} — OpenCode 2.x Multi-Agent CLI

Usage:
  npx atillayalcin-ai-os <command> [options]

Commands:
  install      Install 10 agents, 10 skills, 22 commands, team.yaml, and team/AGENTS.md
  init-ollama  Safely configure Ollama Thinking limits (32k/16k) in opencode.json (+ optional --pin-critic)
  check        Verify all managed files in your OpenCode config directory
  doctor       Inspect platform, opencode.json, Thinking limits, Critic pin, Ollama models, and installed files
  uninstall    Remove ATILLAYALCIN_AI_OS managed files (keeps opencode.json)
  shred        Shred a local tender/contract (PDF/TXT/MD/CSV) into a TCO/lock-in redline report
  mask         Locally mask KVKK/PII entities with a reversible mapping table
  unmask       Restore masked tokens locally using a KVKK mapping table
  version      Print version

Options:
  --copy              Copy files instead of symlinking (default on Windows)
  --symlink           Force symlinks (default on macOS/Linux)
  --offline           Skip live Ollama HTTP check in doctor
  --pin-critic        Pin agents/critic.md to ollama/<critic> during init-ollama
  --primary <model>   Primary Ollama model for init-ollama (default: qwen3.5:9b)
  --critic <model>    Critic Ollama model for init-ollama (default: gemma4:12b)
  --context <tokens>  Context limit for init-ollama (default: 32768)
  --output <tokens>   Output token limit for init-ollama (default: 16384)
  eval                Run local Eval & Model Arena (scripts/eval_runner.py)
  trace-audit         Run forensic session audit or --seal ADR (scripts/trace_audit.py)
  --target <path>     Custom OpenCode config directory (default: ~/.config/opencode)
`);
}


function runPythonScript(scriptRel, passthroughArgs) {
  const scriptPath = path.join(PKG_ROOT, scriptRel);
  const candidates = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
  for (const bin of candidates) {
    const res = spawnSync(bin, [scriptPath, ...passthroughArgs], { stdio: 'inherit' });
    if (!res.error) {
      process.exit(res.status ?? 0);
    }
  }
  console.error('Error: Python 3 is required to run ' + scriptRel + '.');
  process.exit(1);
}


function getV325FlagValue(flagName) {
  const idx = process.argv.indexOf(flagName);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1];
  }
  return null;
}

function runMaskCmd() {
  const inputFile = process.argv[3];
  if (!inputFile || inputFile.startsWith('--')) {
    console.error('[ERROR] Kullanim: npx atillayalcin-ai-os mask <dosya> [--out <cikti>] [--map <tablo.json>] [--custom "A,B"]');
    process.exit(1);
  }
  const absIn = path.resolve(inputFile);
  if (!fs.existsSync(absIn)) {
    console.error(`[ERROR] Dosya bulunamadi: ${absIn}`);
    process.exit(1);
  }
  const customRaw = getV325FlagValue('--custom') || '';
  const customTerms = customRaw ? customRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const raw = fs.readFileSync(absIn, 'utf8');
  const { maskedText, map, stats } = maskText(raw, { customTerms });

  const outFile = path.resolve(getV325FlagValue('--out') || `${absIn}.masked.txt`);
  const mapFile = path.resolve(getV325FlagValue('--map') || `${absIn}.kvkk-map.json`);
  fs.writeFileSync(outFile, maskedText, 'utf8');
  fs.writeFileSync(mapFile, JSON.stringify(map, null, 2), 'utf8');

  console.log(`[OK] KVKK Maskeleme tamamlandi (0 bayt dis cikis)`);
  console.log(`  Maskelenen Alan : ${stats.totalMasked}`);
  console.log(`  Maskeli Dosya   : ${outFile}`);
  console.log(`  Eslestirme Map  : ${mapFile} (Yalnizca yerelde saklayin)`);
}

function runUnmaskCmd() {
  const inputFile = process.argv[3];
  const mapArg = getV325FlagValue('--map');
  if (!inputFile || inputFile.startsWith('--') || !mapArg) {
    console.error('[ERROR] Kullanim: npx atillayalcin-ai-os unmask <maskeli_dosya> --map <tablo.json> [--out <cikti>]');
    process.exit(1);
  }
  const absIn = path.resolve(inputFile);
  const absMap = path.resolve(mapArg);
  if (!fs.existsSync(absIn) || !fs.existsSync(absMap)) {
    console.error('[ERROR] Girdi dosyasi veya eslestirme tablosu bulunamadi.');
    process.exit(1);
  }
  const masked = fs.readFileSync(absIn, 'utf8');
  const map = JSON.parse(fs.readFileSync(absMap, 'utf8'));
  const restored = unmaskText(masked, map);
  const outFile = path.resolve(getV325FlagValue('--out') || `${absIn}.unmasked.txt`);
  fs.writeFileSync(outFile, restored, 'utf8');
  console.log(`[OK] Desifre tamamlandi -> ${outFile}`);
}

async function runShredCmd() {
  const inputFile = process.argv[3];
  if (!inputFile || inputFile.startsWith('--')) {
    console.error('[ERROR] Kullanim: npx atillayalcin-ai-os shred <teklif.pdf|txt|md|csv> [--mask] [--ollama] [--model qwen3.5:9b] [--critic gemma4:12b]');
    process.exit(1);
  }
  const absIn = path.resolve(inputFile);
  if (!fs.existsSync(absIn)) {
    console.error(`[ERROR] Dosya bulunamadi: ${absIn}`);
    process.exit(1);
  }
  const doMask = process.argv.includes('--mask');
  const doOllama = process.argv.includes('--ollama');
  const model = getV325FlagValue('--model') || 'qwen3.5:9b';
  const critic = getV325FlagValue('--critic') || null;
  const customRaw = getV325FlagValue('--custom') || '';
  const customTerms = customRaw ? customRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];

  const result = await shredFile(absIn, { mask: doMask, ollama: doOllama, model, critic, customTerms });
  const outFile = path.resolve(getV325FlagValue('--out') || `${absIn}.redline.md`);
  fs.writeFileSync(outFile, result.reportMd, 'utf8');

  if (doMask && result.maskResult) {
    const mapFile = path.resolve(getV325FlagValue('--map') || `${absIn}.kvkk-map.json`);
    fs.writeFileSync(mapFile, JSON.stringify(result.maskResult.map, null, 2), 'utf8');
    console.log(`[KVKK] ${result.maskResult.stats.totalMasked} hassas alan maskelendi -> ${mapFile}`);
  }

  console.log(`[OK] ATILLAYALCIN_AI_OS Shred Tamamlandi (0 bayt bulut cikisi)`);
  console.log(`  Risk Skoru : ${result.analysis.riskScore}/100 (${result.analysis.severity})`);
  console.log(`  Tuzaklar   : ${result.analysis.findings.length} adet tespit edildi`);
  console.log(`  ADR Muhru  : adr-${result.analysis.adrHash}`);
  console.log(`  Rapor      : ${outFile}`);
}

switch (cmd) {
  case 'install': install(); break;
  case 'init-ollama': initOllama(); break;
  case 'check': check(); break;
  case 'uninstall': uninstall(); break;
  case 'doctor': await doctor(); break;
  case 'eval': runPythonScript(path.join('scripts', 'eval_runner.py'), args.slice(1)); break;
  case 'trace-audit': runPythonScript(path.join('scripts', 'trace_audit.py'), args.slice(1)); break;
  case 'version':
  case '-v':
  case '--version':
    console.log(`atillayalcin-ai-os v${VERSION}`);
    break;
  case 'mask': runMaskCmd(); break;
  case 'unmask': runUnmaskCmd(); break;
  case 'shred': await runShredCmd(); break;

  default:
    help();
}
