#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import { maskText, unmaskText } from '../lib/kvkk-masker.mjs';
import { shredFile } from '../lib/shredder.mjs';
import { getKbStatus, listKbChats, searchKbAsync, readKbChat } from '../lib/knowledge-pool.mjs';
import { installAntigravity, checkAntigravity, uninstallAntigravity } from '../lib/antigravity-bridge.mjs';
import { routeTask, loadRoutingMatrix, resolveVramProfile } from '../lib/model-router.mjs';
import { recordDecisionChain, queryContextGraph, loadGraph, supersedeDecision } from '../lib/context-graph.mjs';
import { addPlaybookBullet, applyPlaybookFeedback, renderPlaybookPrompt, getPlaybooksStatus } from '../lib/playbook-curator.mjs';
import { startStdioMcpServer } from '../lib/mcp-server.mjs';
import { getA2AAgentCard, buildA2AAgentCards, generateA2AKeyPair, signA2ACard, verifyExternalA2ACard } from '../lib/a2a-cards.mjs';
import { startDashboardServer } from '../lib/dashboard-server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, '..');
const VERSION = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;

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
  console.log('Restart OpenCode Desktop / CLI to load all 10 agents and 31 slash commands (including /full-audit, /kb-search, /mcp-audit, /drift-guard, and /harness-eval).');
}

function initOllama() {
  const vramArg = getFlagValue('--vram');
  let vramProf = null;
  if (vramArg) {
    const policy = loadRoutingMatrix();
    vramProf = resolveVramProfile(policy, vramArg);
  }
  const stripOllamaPrefix = (m) => String(m || '').replace(/^ollama\//i, '');
  const primaryModel = getFlagValue('--primary') || (vramProf ? stripOllamaPrefix(vramProf.primaryModel) : 'qwen3.5:9b');
  const criticModel = getFlagValue('--critic') || (vramProf ? stripOllamaPrefix(vramProf.criticModel) : 'gemma4:12b');
  const contextLimit = Number.parseInt(getFlagValue('--context') || String(vramProf ? vramProf.numCtx : 32768), 10) || (vramProf ? vramProf.numCtx : 32768);
  const outputLimit = Number.parseInt(getFlagValue('--output') || String(vramProf ? vramProf.outputLimit : 16384), 10) || (vramProf ? vramProf.outputLimit : 16384);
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
    ollama.models[id].options = {
      ...(ollama.models[id].options || {}),
      num_ctx: contextLimit,
    };
  };

  ensureModel(primaryModel, `${primaryModel} (Primary Local)`);
  ensureModel(criticModel, `${criticModel} (Cross-Model Critic)`);

  if (!config.model) {
    config.model = `ollama/${primaryModel}`;
  }

  fs.writeFileSync(cfgPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  console.log(`[OK] Configured Ollama Thinking limits (context=${contextLimit}, output=${outputLimit}${vramProf ? `, vram=${vramProf.className}` : ''}) in ${cfgPath}`);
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
  checkKnowledgePool();
  checkAntigravityStatus();
  await checkOllama();
  check();
}

function help() {
  console.log(`ATILLAYALCIN_AI_OS v${VERSION} — OpenCode 2.x Multi-Agent CLI

Usage:
  npx atillayalcin-ai-os <command> [options]

Commands:
  install               Install 10 agents, 10 skills, 31 commands, team.yaml, and team/AGENTS.md (OpenCode)
  install-antigravity   Install Sovereign Kernel rule + 41 Agent Skills into Google Antigravity (~/.gemini/config or --workspace)
  check-antigravity     Verify ATILLAYALCIN_AI_OS Antigravity installation
  uninstall-antigravity Remove ATILLAYALCIN_AI_OS rule & aios-* skills from Antigravity (keeps user files)
  init-ollama           Safely configure Ollama Thinking limits & num_ctx in opencode.json (+ --vram 12|16|24|32, --pin-critic)
  check                 Verify all managed files in your OpenCode config directory
  doctor                Inspect platform, opencode.json, Thinking limits, Critic pin, Knowledge Pool, Antigravity, Ollama, and files
  uninstall             Remove ATILLAYALCIN_AI_OS managed files (keeps opencode.json)
  kb                    Query local Google Drive Gemini Knowledge Pool (status | list | search | read)
  route                 Dynamic Tier-0/1/2 Privacy & TCO Model Router (policies/routing_matrix.yaml)
  trust                 Deterministic Trust & 30-Day Decay Engine (scripts/guardrail_engine.py)
  graph                 Dual Memory & Dynamic Context Graph (status | record | query)
  shred                 Shred a local tender/contract (PDF/TXT/MD/CSV) into a TCO/lock-in redline report
  mask                  Locally mask KVKK/PII entities with a reversible mapping table
  unmask                Restore masked tokens locally using a KVKK mapping table
  version               Print version

Options:
  --copy              Copy files instead of symlinking (default on Windows)
  --symlink           Force symlinks (default on macOS/Linux)
  --offline           Skip live Ollama HTTP check in doctor
  --pin-critic        Pin agents/critic.md to ollama/<critic> during init-ollama
  --vram <12|16|24|32> VRAM class profile for init-ollama & route (sets num_ctx + local model tier)
  --primary <model>   Primary Ollama model for init-ollama (default: qwen3.5:9b)
  --critic <model>    Critic Ollama model for init-ollama (default: gemma4:12b)
  --context <tokens>  Context limit for init-ollama (default: 32768)
  --output <tokens>   Output token limit for init-ollama (default: 16384)
  eval                Run local Eval & Model Arena (scripts/eval_runner.py)
  trace-audit         Run forensic session audit, --seal ADR, or --lock-tests/--verify-tests (scripts/trace_audit.py)
  guard-output        Run OWASP ASI01/ASI02 PostToolUse injection shield (scripts/posttool_injection_guard.py)
  mcp-audit           Run OWASP Agentic ASI01-ASI05 MCP & tool-descriptor hash-pin audit (scripts/mcp_security_audit.py)
  drift-guard         Run runtime Goal-Anchor & Scope-Creep Watchdog with HITL gate (scripts/drift_guard.py)
  memory-compact      Compact .team/ ADR memory or --pack bloated logs into a strict token budget (scripts/memory_compact.py)
  harness-eval        Run DOM-F deterministic Agent Harness benchmark & scorecard (scripts/harness_eval.py)
  dashboard           Launch zero-dependency local Governance Control Tower UI on 127.0.0.1 (--port 4510, --no-open)
  playbook            Manage ACE domain playbooks (status|add|feedback|render)
  mcp-serve           Start zero-dependency stateless stdio MCP server (2026-07-28 spec)
  a2a                 Export/sign/verify A2A v1.0 Agent Cards (cards | keygen | sign | verify — JWS for external peers)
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

function checkKnowledgePool() {
  const status = getKbStatus(getV325FlagValue('--kb'));
  if (status.ready) {
    console.log(`  KnowledgePool : [OK] ${status.root} (${status.indexedCount} indexed, ${status.archiveFileCount} archive files, ${status.totalSizeMB} MB)`);
  } else {
    console.log(`  KnowledgePool : [INFO] not mounted at ${status.root} (set AIOS_KB_PATH or --kb <dir>)`);
  }
}

async function runKbCmd() {
  const sub = args[1] || 'status';
  const kbPath = getV325FlagValue('--kb');
  const asJson = args.includes('--json');
  const doMask = args.includes('--mask');
  const titleOnly = args.includes('--title-only');
  const limit = Number.parseInt(getV325FlagValue('--limit') || '10', 10) || 10;
  const tail = Number.parseInt(getV325FlagValue('--tail') || '0', 10) || 0;
  const maxChars = Number.parseInt(getV325FlagValue('--max-chars') || '24000', 10) || 24000;
  const sort = getV325FlagValue('--sort') || 'recent';
  const customRaw = getV325FlagValue('--custom') || '';
  const customTerms = customRaw ? customRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];

  // Collect positional tokens after `kb <sub>` skipping flag/value pairs
  const valueFlags = new Set(['--kb', '--limit', '--tail', '--max-chars', '--sort', '--custom']);
  const positional = [];
  for (let i = 2; i < args.length; i++) {
    const tok = args[i];
    if (valueFlags.has(tok)) {
      i += 1;
      continue;
    }
    if (tok.startsWith('--')) continue;
    positional.push(tok);
  }
  const queryText = positional.join(' ').trim();

  try {
    if (sub === 'status') {
      const st = getKbStatus(kbPath);
      if (asJson) { console.log(JSON.stringify(st, null, 2)); return; }
      console.log(`ATILLAYALCIN_AI_OS Knowledge Pool (${st.source})`);
      console.log(`  Dizin        : ${st.root}`);
      console.log(`  Durum        : ${st.ready ? '[OK] Hazir (yerel, 0 bulut cikisi)' : '[WARN] Dizin veya arsiv bulunamadi'}`);
      console.log(`  Ana Indeks   : ${st.indexExists ? `[OK] ${st.indexedCount} sohbet` : '[WARN] Bulunamadi'}`);
      console.log(`  Sohbet Arsivi: ${st.archiveExists ? `[OK] ${st.archiveFileCount} dosya (${st.totalSizeMB} MB)` : '[WARN] Bulunamadi'}`);
      if (st.meta && st.meta.lastUpdated) {
        console.log(`  Guncelleme   : ${st.meta.lastUpdated} (Sol menu eslesmesi: ${st.meta.matchedSidebar ?? '-'}/${st.meta.totalChats ?? st.indexedCount})`);
      }
      return;
    }

    if (sub === 'list') {
      const listLimit = Number.parseInt(getV325FlagValue('--limit') || '20', 10) || 20;
      const res = listKbChats(kbPath, { limit: listLimit, sort });
      if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
      console.log(`[OK] Knowledge Pool (${res.total} sohbet, siralama=${sort}, ilk ${res.items.length}):`);
      for (const item of res.items) {
        console.log(`  [${item.id}] (${item.lastDate || item.firstDate} | ${item.turns} tur) ${item.title}`);
      }
      return;
    }

    if (sub === 'search') {
      if (!queryText) {
        console.error('[ERROR] Kullanim: npx atillayalcin-ai-os kb search "<sorgu>" [--kb <dizin>] [--limit 10] [--title-only] [--mask] [--json]');
        process.exit(1);
      }
      const res = await searchKbAsync(kbPath, queryText, { limit, titleOnly, maskPii: doMask, customTerms });
      if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
      console.log(`[OK] KB Arama: "${res.query}" — ${res.totalMatches} eslesme (${res.totalScanned} sohbet tarandi${res.masked ? ', KVKK maskeli' : ''})`);
      if (res.results.length === 0) {
        console.log('  Eslesen sohbet bulunamadi.');
        return;
      }
      for (const r of res.results) {
        console.log(`\n[${r.id}] ${r.title} (${r.firstDate}..${r.lastDate} | ${r.turns} tur | skor=${r.score})`);
        if (r.url) console.log(`  URL   : ${r.url}`);
        console.log(`  Dosya : ${r.relPath}`);
        for (const s of r.snippets) {
          console.log(`  > ${s}`);
        }
      }
      return;
    }

    if (sub === 'read') {
      if (!queryText) {
        console.error('[ERROR] Kullanim: npx atillayalcin-ai-os kb read <8-karakter-ID|baslik> [--kb <dizin>] [--tail 10] [--max-chars 24000] [--mask] [--json]');
        process.exit(1);
      }
      const res = readKbChat(kbPath, queryText, { tail, maxChars, maskPii: doMask, customTerms });
      if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
      console.log(`[OK] [${res.entry.id}] ${res.entry.title} (${res.entry.firstDate}..${res.entry.lastDate} | ${res.entry.turns} tur${res.masked ? ` | KVKK maskeli: ${res.maskStats.totalMasked} alan` : ''})`);
      if (res.entry.url) console.log(`URL: ${res.entry.url}`);
      console.log('');
      console.log(res.content);
      return;
    }

    console.error('[ERROR] Bilinmeyen kb alt komutu. Kullanim: kb <status|list|search|read> [secenekler]');
    process.exit(1);
  } catch (err) {
    console.error(`[ERROR] ${err.message}`);
    process.exit(1);
  }
}

function getAntigravityOpts() {
  return {
    workspace: getV325FlagValue('--workspace'),
    target: getV325FlagValue('--target'),
    version: VERSION,
  };
}

function checkAntigravityStatus() {
  const res = checkAntigravity(PKG_ROOT, {});
  if (res.ok) {
    console.log(`  Antigravity   : [OK] ${res.root} (${res.expected} items: 1 rule + ${res.expected - 1} skills)`);
  } else {
    console.log(`  Antigravity   : [INFO] not installed at ${res.root} (run: node bin/cli.mjs install-antigravity)`);
  }
}

function runInstallAntigravity() {
  const res = installAntigravity(PKG_ROOT, getAntigravityOpts());
  console.log(`[OK] ATILLAYALCIN_AI_OS v${VERSION} installed into Antigravity (${res.scope}) at ${res.root} (${res.totalItems} items).`);
  console.log(`  Rule   : ${res.rulePath}`);
  console.log(`  Skills : ${res.coreSkillCount} core domain skills + ${res.commandSkillCount} workflow slash skills (aios-*)`);
  console.log('');
  console.log('Restart Antigravity App / IDE to activate all rules and /aios-* slash commands (e.g. /aios-kb-search, /aios-full-audit).');
}

function runCheckAntigravity() {
  const res = checkAntigravity(PKG_ROOT, getAntigravityOpts());
  if (!res.ok) {
    for (const m of res.missing) console.error(`[MISSING] ${m}`);
    console.error(`[FAIL] ${res.missing.length} of ${res.expected} Antigravity items are missing in ${res.root}.`);
    process.exit(1);
  }
  console.log(`[OK] Verified all ${res.expected} Antigravity items (${res.scope}) in ${res.root}.`);
}

function runUninstallAntigravity() {
  const res = uninstallAntigravity(PKG_ROOT, getAntigravityOpts());
  console.log(`[OK] Removed ${res.removed} Antigravity items (${res.scope}) from ${res.root} (user rules/skills untouched).`);
}

function runRouteCmd() {
  const domain = getV325FlagValue('--domain');
  const trustRaw = getV325FlagValue('--trust');
  const trustPath = getV325FlagValue('--policy');
  const routingPolicyPath = getV325FlagValue('--routing-policy');
  const ttcBudget = getV325FlagValue('--ttc');
  const vramGb = getV325FlagValue('--vram');
  const now = getV325FlagValue('--now');
  const hasPii = args.includes('--has-pii');
  const airGapped = args.includes('--air-gapped');
  const preferLocalTtc = args.includes('--local-ttc');
  const asJson = args.includes('--json');

  const valueFlags = new Set(['--domain', '--trust', '--policy', '--routing-policy', '--ttc', '--vram', '--now']);
  const positional = [];
  for (let i = 1; i < args.length; i++) {
    const tok = args[i];
    if (valueFlags.has(tok)) { i += 1; continue; }
    if (tok.startsWith('--')) continue;
    positional.push(tok);
  }
  const promptText = positional.join(' ').trim();
  const res = routeTask(promptText, {
    domain,
    hasPii,
    airGapped,
    preferLocalTtc,
    ttcBudget: ttcBudget || undefined,
    vramGb: vramGb || undefined,
    trustPath: trustPath || undefined,
    routingPolicyPath: routingPolicyPath || undefined,
    now: now || undefined,
    trustOverride: trustRaw !== null ? Number(trustRaw) : null,
  });

  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  console.log(`[ROUTE] ${res.tier} — ${res.label}`);
  console.log(`  Domain        : ${res.domain} (trust=${res.trustScore}/100, spot_check=${Math.round(res.spotCheckRate * 100)}%)`);
  console.log(`  Primary Model : ${res.primaryModel}`);
  console.log(`  Critic Model  : ${res.criticModel} (required=${res.requireCritic})`);
  console.log(`  Privacy Lock  : cloudAllowed=${res.cloudAllowed}, maskRequired=${res.maskRequired}`);
  console.log(`  Est. TCO      : $${res.estimatedCostPer1MUsd.toFixed(2)} / 1M tokens`);
  if (res.vramProfile) {
    console.log(`  VRAM Profile  : ${res.vramProfile.className} (num_ctx=${res.vramProfile.numCtx}, output=${res.vramProfile.outputLimit}, schedule=${res.vramProfile.vramSchedule})`);
  }
  if (res.ttc) {
    console.log(
      `  TTC Plan      : budget=${res.ttc.budget} | think=${res.ttc.think} | rollouts=${res.ttc.rollouts} ` +
      `| listwiseMerge=${res.ttc.listwiseMerge} | vram=${res.ttc.vramSchedule} (keep_alive=${res.ttc.ollamaKeepAlive})`
    );
  }
  console.log(`  Policy        : v${res.policyVersion} (${res.policyPath})`);
  console.log(`  Reasons       : ${res.reasons.join(', ')}`);
}

async function runGraphCmd() {
  const sub = args[1] || 'status';
  const graphPath = path.resolve(getV325FlagValue('--graph') || path.join(PKG_ROOT, '.team', 'context_graph.json'));
  const asJson = args.includes('--json');
  const useOllama = args.includes('--ollama');

  if (sub === 'status') {
    const g = loadGraph(graphPath);
    const adrs = g.nodes.filter((n) => n.type === 'ADR');
    const activeAdrs = adrs.filter((n) => (n.status || 'active') === 'active').length;
    const supersededAdrs = adrs.filter((n) => n.status === 'superseded').length;
    const chats = g.nodes.filter((n) => n.type === 'CHAT').length;
    const info = {
      graphPath,
      exists: fs.existsSync(graphPath),
      nodes: g.nodes.length,
      edges: g.edges.length,
      adrs: adrs.length,
      activeAdrs,
      supersededAdrs,
      chats,
      updatedAt: g.updated_at,
    };
    if (asJson) { console.log(JSON.stringify(info, null, 2)); return; }
    console.log(`ATILLAYALCIN_AI_OS Context Graph (${graphPath})`);
    console.log(`  Nodes : ${info.nodes} (ADR=${info.adrs} [active=${activeAdrs}, superseded=${supersededAdrs}], CHAT=${chats})`);
    console.log(`  Edges : ${info.edges}`);
    return;
  }

  if (sub === 'record') {
    const title = getV325FlagValue('--title');
    if (!title) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs graph record --title "..." [--adr ADR-001] [--domain DOM-D] [--command /tco] [--model ollama/qwen3.5:9b] [--score 92] [--outcome pass] [--savings "$45k"] [--chat ea1c75ea] [--supersedes ADR-000] [--valid-until 2027-12-31] [--ollama]');
      process.exit(1);
    }
    const res = await recordDecisionChain(graphPath, {
      adrId: getV325FlagValue('--adr') || undefined,
      title,
      domain: getV325FlagValue('--domain') || 'DOM-B',
      command: getV325FlagValue('--command') || '/tco',
      model: getV325FlagValue('--model') || 'ollama/qwen3.5:9b',
      modelScore: getV325FlagValue('--score') ? Number(getV325FlagValue('--score')) : null,
      outcome: getV325FlagValue('--outcome') || 'verified',
      savings: getV325FlagValue('--savings') || '',
      chatId: getV325FlagValue('--chat') || undefined,
      notes: getV325FlagValue('--notes') || '',
      supersedes: getV325FlagValue('--supersedes') || undefined,
      contradicts: getV325FlagValue('--contradicts') || undefined,
      validUntil: getV325FlagValue('--valid-until') || undefined,
      supersedeReason: getV325FlagValue('--reason') || undefined,
      useOllama,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
    const supInfo = res.supersededIds.length > 0 ? ` | supersedes=${res.supersededIds.join(',')}` : '';
    console.log(`[OK] Context Graph kaydedildi: ${res.adrId} (${res.domain} | ${res.command} -> ${res.outcome}${res.savings ? ` | ${res.savings}` : ''}${supInfo}, embedding=${res.embeddingUsed})`);
    return;
  }

  if (sub === 'supersede') {
    const oldId = args[2];
    const newId = args[3];
    if (!oldId || !newId || oldId.startsWith('--') || newId.startsWith('--')) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs graph supersede <eski-ADR> <yeni-ADR> [--reason "..."] [--graph <yol>] [--json]');
      process.exit(1);
    }
    const res = supersedeDecision(graphPath, oldId, newId, {
      reason: getV325FlagValue('--reason') || '',
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
    console.log(`[OK] ADR guncellendi: ${res.superseded} -> SUPERSEDED_BY ${res.supersededBy}`);
    return;
  }

  if (sub === 'query') {
    const valueFlags = new Set(['--graph', '--domain', '--top', '--now']);
    const positional = [];
    for (let i = 2; i < args.length; i++) {
      const tok = args[i];
      if (valueFlags.has(tok)) { i += 1; continue; }
      if (tok.startsWith('--')) continue;
      positional.push(tok);
    }
    const q = positional.join(' ').trim();
    if (!q) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs graph query "<sorgu>" [--domain DOM-D] [--top 5] [--include-superseded] [--ollama] [--json]');
      process.exit(1);
    }
    const res = await queryContextGraph(graphPath, q, {
      domain: getV325FlagValue('--domain') || undefined,
      topK: Number.parseInt(getV325FlagValue('--top') || '5', 10) || 5,
      includeSuperseded: args.includes('--include-superseded'),
      includeExpired: args.includes('--include-expired'),
      now: getV325FlagValue('--now') || undefined,
      useOllama,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
    console.log(`[OK] Context Graph Arama: "${res.query}" (${res.embeddingMode}, ${res.results.length} sonuc, filtrelenen eski=${res.filteredSupersededCount})`);
    for (const r of res.results) {
      const m = r.node.metadata || {};
      const stateTag = r.node.supersededBy ? ` [SUPERSEDED_BY:${r.node.supersededBy}]` : '';
      console.log(`  [${r.node.id}] (${r.node.domain} | skor=${r.score}${stateTag}) ${r.node.label} -> ${m.command || '-'} | ${m.outcome || '-'} ${m.savings ? `(${m.savings})` : ''}`);
    }
    return;
  }

  console.error('[ERROR] Bilinmeyen graph alt komutu. Kullanim: graph <status|record|supersede|query>');
  process.exit(1);
}

function runPlaybookCmd() {
  const sub = args[1] || 'status';
  const dir = path.resolve(getV325FlagValue('--dir') || path.join(PKG_ROOT, '.team', 'playbooks'));
  const asJson = args.includes('--json');

  if (sub === 'status') {
    const st = getPlaybooksStatus(dir);
    if (asJson) { console.log(JSON.stringify(st, null, 2)); return; }
    console.log(`ATILLAYALCIN_AI_OS ACE Playbooks (${st.playbooksDir})`);
    if (st.domains.length === 0) {
      console.log('  Henuz kayitli domain oyun kitabi yok.');
      return;
    }
    for (const d of st.domains) {
      console.log(`  ${d.domain} | active=${d.active} | retired=${d.retired} | total=${d.total}`);
    }
    return;
  }

  if (sub === 'add') {
    const domain = getV325FlagValue('--domain') || 'DOM-B';
    const rule = getV325FlagValue('--rule');
    if (!rule) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs playbook add --domain DOM-D --rule "..." [--section traps] [--adr ADR-0042] [--dir <yol>] [--json]');
      process.exit(1);
    }
    const tagsRaw = getV325FlagValue('--tags') || '';
    const res = addPlaybookBullet(dir, domain, {
      rule,
      section: getV325FlagValue('--section') || 'strategies',
      sourceAdr: getV325FlagValue('--adr') || undefined,
      tags: tagsRaw ? tagsRaw.split(',').map((t) => t.trim()).filter(Boolean) : [],
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
    console.log(`[OK] ACE Playbook (${res.action}): ${res.bullet.id} [${res.bullet.section}] (+${res.bullet.helpful}/-${res.bullet.harmful})`);
    return;
  }

  if (sub === 'feedback') {
    const domain = getV325FlagValue('--domain');
    const id = getV325FlagValue('--id');
    const verdict = getV325FlagValue('--verdict');
    if (!domain || !id || !verdict) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs playbook feedback --domain DOM-D --id PB-DOM-D-001 --verdict <helpful|harmful> [--dir <yol>] [--json]');
      process.exit(1);
    }
    const res = applyPlaybookFeedback(dir, domain, id, verdict);
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
    console.log(`[OK] ACE Playbook Feedback: ${res.bullet.id} -> status=${res.bullet.status} (+${res.bullet.helpful}/-${res.bullet.harmful})`);
    return;
  }

  if (sub === 'render') {
    const domain = getV325FlagValue('--domain') || 'DOM-B';
    const maxBullets = Number.parseInt(getV325FlagValue('--max') || '15', 10) || 15;
    const res = renderPlaybookPrompt(dir, domain, {
      maxBullets,
      includeRetired: args.includes('--include-retired'),
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return; }
    process.stdout.write(res.markdown);
    return;
  }

  console.error('[ERROR] Bilinmeyen playbook alt komutu. Kullanim: playbook <status|add|feedback|render>');
  process.exit(1);
}

function runA2ACmd() {
  const sub = args[1] || 'cards';
  const asJson = args.includes('--json');
  const writeManifest = args.includes('--write');
  const agentId = getV325FlagValue('--agent');

  if (sub === 'keygen') {
    const outDir = path.resolve(getV325FlagValue('--out-dir') || path.join(PKG_ROOT, '.team', 'keys'));
    fs.mkdirSync(outDir, { recursive: true });
    const kp = generateA2AKeyPair();
    const privPath = path.join(outDir, 'a2a-private.pem');
    const pubPath = path.join(outDir, 'a2a-public.pem');
    fs.writeFileSync(privPath, kp.privateKeyPem, { encoding: 'utf8', mode: 0o600 });
    fs.writeFileSync(pubPath, kp.publicKeyPem, 'utf8');
    const info = { algorithm: kp.algorithm, privateKeyPath: privPath, publicKeyPath: pubPath };
    if (asJson) { console.log(JSON.stringify(info, null, 2)); return; }
    console.log(`[OK] Generated A2A v1.0 EdDSA (Ed25519) keypair in ${outDir}`);
    console.log(`  Private Key : ${privPath} (keep strictly local)`);
    console.log(`  Public Key  : ${pubPath}`);
    return;
  }

  if (sub === 'sign') {
    const cardPath = getV325FlagValue('--card') || path.join(PKG_ROOT, 'a2a', 'agent-cards.json');
    const keyPath = getV325FlagValue('--key');
    if (!keyPath || !fs.existsSync(path.resolve(keyPath))) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs a2a sign --key <a2a-private.pem> [--card <card.json>] [--kid aios-v510] [--out <signed.json>]');
      process.exit(1);
    }
    const cardObj = JSON.parse(fs.readFileSync(path.resolve(cardPath), 'utf8'));
    const privPem = fs.readFileSync(path.resolve(keyPath), 'utf8');
    const kid = getV325FlagValue('--kid') || `aios-${VERSION}`;
    const signed = signA2ACard(cardObj, privPem, { kid });
    const outPath = getV325FlagValue('--out');
    if (outPath) {
      fs.writeFileSync(path.resolve(outPath), `${JSON.stringify(signed, null, 2)}\n`, 'utf8');
      console.log(`[OK] Signed A2A v1.0 Agent Card (alg=EdDSA, kid=${kid}) -> ${path.resolve(outPath)}`);
    } else {
      console.log(JSON.stringify(signed, null, 2));
    }
    return;
  }

  if (sub === 'verify') {
    const cardPath = getV325FlagValue('--card');
    const pubPath = getV325FlagValue('--pubkey');
    if (!cardPath || !pubPath || !fs.existsSync(path.resolve(cardPath)) || !fs.existsSync(path.resolve(pubPath))) {
      console.error('[ERROR] Kullanim: node bin/cli.mjs a2a verify --card <external-signed-card.json> --pubkey <peer-public.pem> [--kid <expected-kid>] [--json]');
      process.exit(1);
    }
    const cardObj = JSON.parse(fs.readFileSync(path.resolve(cardPath), 'utf8'));
    const pubPem = fs.readFileSync(path.resolve(pubPath), 'utf8');
    const expectedKid = getV325FlagValue('--kid');
    const res = verifyExternalA2ACard(cardObj, pubPem, { expectedKid: expectedKid || null, pkgRoot: PKG_ROOT });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(`[A2A-VERIFY] Verdict: ${res.verdict} | valid=${res.valid} | sig=${res.signatureValid} | kid=${res.kid || '-'} | scope=${res.scope}`);
      for (const e of res.errors) {
        console.log(`  [FAIL] ${e.code}: ${e.detail}`);
      }
    }
    if (!res.valid) process.exit(2);
    return;
  }

  if (sub !== 'cards') {
    console.error('[ERROR] Kullanim: node bin/cli.mjs a2a <cards|keygen|sign|verify> [secenekler]');
    process.exit(1);
  }

  if (writeManifest) {
    const manifest = buildA2AAgentCards(PKG_ROOT);
    const outPath = path.join(PKG_ROOT, 'a2a', 'agent-cards.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    console.log(`[OK] A2A Agent Cards manifest written to ${outPath} (${manifest.agents.length} agents).`);
    return;
  }

  const res = getA2AAgentCard(PKG_ROOT, agentId || null);
  if (asJson || agentId) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  console.log(`ATILLAYALCIN_AI_OS A2A Agent Cards (protocol=${res.protocol}, v${res.schema_version})`);
  for (const a of res.agents) {
    console.log(`  ${a.id.padEnd(18)} | ${a.domain.padEnd(15)} | ${a.privacyTier} | skills=${a.skills.length}`);
  }
}

switch (cmd) {
  case 'install': install(); break;
  case 'install-antigravity': runInstallAntigravity(); break;
  case 'check-antigravity': runCheckAntigravity(); break;
  case 'uninstall-antigravity': runUninstallAntigravity(); break;
  case 'init-ollama': initOllama(); break;
  case 'check': check(); break;
  case 'uninstall': uninstall(); break;
  case 'doctor': await doctor(); break;
  case 'eval': runPythonScript(path.join('scripts', 'eval_runner.py'), args.slice(1)); break;
  case 'trace-audit': runPythonScript(path.join('scripts', 'trace_audit.py'), args.slice(1)); break;
  case 'guard-output': runPythonScript(path.join('scripts', 'posttool_injection_guard.py'), args.slice(1)); break;
  case 'mcp-audit': runPythonScript(path.join('scripts', 'mcp_security_audit.py'), args.slice(1)); break;
  case 'drift-guard': runPythonScript(path.join('scripts', 'drift_guard.py'), args.slice(1)); break;
  case 'memory-compact': runPythonScript(path.join('scripts', 'memory_compact.py'), args.slice(1)); break;
  case 'harness-eval': runPythonScript(path.join('scripts', 'harness_eval.py'), args.slice(1)); break;
  case 'dashboard': {
    const portArg = getV325FlagValue('--port');
    const port = portArg !== null ? Number.parseInt(portArg, 10) : 4510;
    const noOpen = args.includes('--no-open');
    const { url } = await startDashboardServer({ pkgRoot: PKG_ROOT, port: Number.isFinite(port) ? port : 4510 });
    console.log(`[OK] ATILLAYALCIN_AI_OS v${VERSION} Governance Control Tower running at ${url}`);
    console.log('     Zero-Exfiltration Mode: bound strictly to 127.0.0.1 (0 external CDN calls). Press Ctrl+C to stop.');
    if (!noOpen) {
      try {
        if (process.platform === 'win32') {
          spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
        } else if (process.platform === 'darwin') {
          spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
        } else {
          spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
        }
      } catch {
        // Headless fallback: user can open URL manually
      }
    }
    break;
  }
  case 'trust': runPythonScript(path.join('scripts', 'guardrail_engine.py'), args.slice(1)); break;
  case 'route': runRouteCmd(); break;
  case 'graph': await runGraphCmd(); break;
  case 'playbook': runPlaybookCmd(); break;
  case 'mcp-serve': startStdioMcpServer({ pkgRoot: PKG_ROOT }); break;
  case 'a2a': runA2ACmd(); break;
  case 'version':
  case '-v':
  case '--version':
    console.log(`atillayalcin-ai-os v${VERSION}`);
    break;
  case 'kb': await runKbCmd(); break;
  case 'mask': runMaskCmd(); break;
  case 'unmask': runUnmaskCmd(); break;
  case 'shred': await runShredCmd(); break;

  default:
    help();
}
