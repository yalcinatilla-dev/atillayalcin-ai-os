/**
 * ATILLAYALCIN_AI_OS v410.0.0 — Zero-Dependency Native MCP Server (stdio JSON-RPC 2.0)
 * Compliant with Linux Foundation AAIF Model Context Protocol (2026-07-28 + backward compatible).
 * Exposes ATILLAYALCIN_AI_OS deterministic runtime capabilities as standard MCP tools:
 *   - aios_route            (Policy-driven Tier-0/1/1.5/2 + Local TTC router)
 *   - aios_mask_pii         (Mod-10 TCKN + Secret + KVKK masking)
 *   - aios_graph_query      (State-Aware Context Graph with SUPERSEDES filtering)
 *   - aios_playbook_render  (ACE Domain Playbook Delta Curator)
 *   - aios_kb_search        (Local Drive Knowledge Pool — mandatory --mask safety lock)
 *   - aios_guard_output     (OWASP ASI01/ASI02 indirect prompt injection scanner)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { routeTask } from './model-router.mjs';
import { maskText } from './kvkk-masker.mjs';
import { queryContextGraph } from './context-graph.mjs';
import { renderPlaybookPrompt } from './playbook-curator.mjs';
import { searchKbAsync } from './knowledge-pool.mjs';
import { verifyExternalA2ACard } from './a2a-cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

export const MCP_PROTOCOL_VERSION = '2026-07-28';

function getPkgVersion(pkgRoot = PKG_ROOT) {
  try {
    return JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8')).version || '410.0.0';
  } catch {
    return '410.0.0';
  }
}

function canonicalJson(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonicalJson).join(',')}]`;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export function computeToolDescriptorHashes(tools = MCP_TOOLS) {
  const hashes = {};
  for (const tool of tools) {
    const payload = canonicalJson({
      name: tool.name,
      description: tool.description || '',
      inputSchema: tool.inputSchema || {},
    });
    hashes[tool.name] = crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
  }
  return hashes;
}

export const MCP_TOOLS = [
  {
    name: 'aios_route',
    description: 'Route a task through ATILLAYALCIN_AI_OS Tier-0/1/1.5/2 privacy, TCO, and local Test-Time Compute (TTC) policy engine.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Task description or prompt text to classify and route.' },
        domain: { type: 'string', description: 'Optional domain override (DOM-A..DOM-H).' },
        preferLocalTtc: { type: 'boolean', description: 'Force $0 local Tier-1.5 Test-Time Compute instead of cloud Tier-2.' },
        ttcBudget: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Optional TTC reasoning budget override.' },
        airGapped: { type: 'boolean', description: 'Enforce strict Tier-0 zero-exfiltration local lock.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'aios_mask_pii',
    description: 'Mask Turkish KVKK PII (mod-10 TCKN, IBAN, VKN, phone, email) and credentials (API keys, JWT, PEM private keys) locally.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Raw text to redact locally.' },
        customTerms: { type: 'array', items: { type: 'string' }, description: 'Optional custom entity names to mask.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'aios_graph_query',
    description: 'Query the State-Aware Context Graph (ADR -> Command -> Model -> Outcome), filtering superseded/expired ADRs by default.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query in Turkish or English.' },
        domain: { type: 'string', description: 'Optional domain filter (DOM-A..DOM-H).' },
        topK: { type: 'integer', description: 'Maximum number of results (default: 5).' },
        includeSuperseded: { type: 'boolean', description: 'Include superseded ADRs (default: false).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'aios_playbook_render',
    description: 'Render the KV-cache-friendly ACE Domain Playbook rules for a given operational domain (DOM-A..DOM-H).',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', description: 'Target domain (DOM-A..DOM-H).' },
        maxBullets: { type: 'integer', description: 'Maximum active rules to include (default: 15).' },
      },
      required: ['domain'],
    },
  },
  {
    name: 'aios_kb_search',
    description: 'Search the local Google Drive Gemini Knowledge Pool with mandatory KVKK masking (0 raw PII exposure).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Turkish-aware search query.' },
        limit: { type: 'integer', description: 'Max matching chats (default: 5).' },
        kbPath: { type: 'string', description: 'Optional custom KB directory path.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'aios_guard_output',
    description: 'Scan untrusted external tool output or RFP text for OWASP ASI01/ASI02 indirect prompt injection and MCP poisoning.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Untrusted content to scan.' },
        source: { type: 'string', description: 'Source tool or document label (default: mcp_tool_output).' },
      },
      required: ['text'],
    },
  },
  {
    name: 'aios_trust_verify_chain',
    description: 'Verify tamper-evident SHA-256 hash-chained JSONL telemetry (.team/aios_telemetry.jsonl) integrity.',
    inputSchema: {
      type: 'object',
      properties: {
        telemetryPath: { type: 'string', description: 'Optional custom JSONL telemetry path.' },
      },
    },
  },
  {
    name: 'aios_compliance_seal',
    description: 'Generate an EU AI Act (2024/1689) + KVKK Article 11 SHA-256 Compliance Receipt for a local ADR or report file.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to the local artifact file to seal.' },
        riskTier: { type: 'string', enum: ['minimal', 'limited', 'high-risk'], description: 'EU AI Act risk classification (default: limited).' },
        hitlApprover: { type: 'string', description: 'KVKK Art. 11 human-in-the-loop approver identifier.' },
        residency: { type: 'string', description: 'Data residency profile (default: tier0-local).' },
        domain: { type: 'string', description: 'Operational domain (DOM-A..DOM-H).' },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'aios_mcp_audit',
    description: 'Run OWASP Agentic ASI01-ASI05 security audit, Shadow MCP check, and SHA-256 tool-descriptor pinning verification.',
    inputSchema: {
      type: 'object',
      properties: {
        configPath: { type: 'string', description: 'Optional path to opencode.json / MCP config file to audit.' },
        policyPath: { type: 'string', description: 'Optional path to mcp_allowlist.json policy.' },
        descriptorsPath: { type: 'string', description: 'Optional path to tool descriptors JSON for SHA-256 rug-pull check.' },
      },
    },
  },
  {
    name: 'aios_drift_check',
    description: 'Check a live agent step against a locked Goal Anchor for scope/path escape, unauthorized network jump, step overrun, or semantic goal drift (HITL gate).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'Current step description or proposed action.' },
        statePath: { type: 'string', description: 'Path to drift anchor JSON state file.' },
        paths: { type: 'array', items: { type: 'string' }, description: 'Optional touched/target file paths.' },
        step: { type: 'integer', description: 'Optional explicit step counter.' },
      },
      required: ['action', 'statePath'],
    },
  },
  {
    name: 'aios_context_pack',
    description: 'Distill bloated tool outputs or logs into a strict token-budgeted keep/summarize/drop context pack (12 GB VRAM num_ctx friendly).',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Raw text, terminal output, or transcript to pack.' },
        maxTokens: { type: 'integer', description: 'Maximum token budget (default: 6000).' },
        goal: { type: 'string', description: 'Optional active task goal to prioritize relevant lines.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'aios_harness_eval',
    description: 'Run DOM-F deterministic Agent Harness benchmark across context distillation, security filter, drift containment, reward-hack defense, and VRAM routing.',
    inputSchema: {
      type: 'object',
      properties: {
        suitePath: { type: 'string', description: 'Optional custom JSONL harness suite path.' },
        baselinePath: { type: 'string', description: 'Optional baseline scorecard JSON path for regression diff.' },
      },
    },
  },
  {
    name: 'aios_a2a_verify',
    description: 'Verify an EXTERNAL 3rd-party A2A v1.0 Agent Card (schema, supportedInterfaces egress safety, and EdDSA JWS signature). Not needed for internal DOM-A..H calls.',
    inputSchema: {
      type: 'object',
      properties: {
        card: { type: 'object', description: 'Signed external A2A v1.0 Agent Card JSON object.' },
        publicKeyPem: { type: 'string', description: 'Ed25519 public key in PEM format.' },
        expectedKid: { type: 'string', description: 'Optional expected JWS key ID (kid).' },
      },
      required: ['card', 'publicKeyPem'],
    },
  },
];

function runPythonJson(pkgRoot, scriptRel, scriptArgs, stdinStr = null) {
  const scriptPath = path.join(pkgRoot, scriptRel);
  const candidates = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
  for (const bin of candidates) {
    const res = spawnSync(bin, [scriptPath, ...scriptArgs], {
      input: stdinStr ?? undefined,
      encoding: 'utf8',
    });
    if (res.error) continue;
    const rawOut = ((res.stdout || '').trim() || (res.stderr || '').trim());
    try {
      return { status: res.status ?? 0, data: JSON.parse(rawOut) };
    } catch {
      return { status: res.status ?? 0, data: { raw: rawOut } };
    }
  }
  return { status: 1, data: { error: `Python 3 runtime not available for ${scriptRel}` } };
}

function runPythonGuardOutput(pkgRoot, text, source) {
  const payload = JSON.stringify({ tool_name: source || 'mcp_tool_output', tool_output: String(text || '') });
  const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'posttool_injection_guard.py'), ['--json'], payload);
  if (data && data.decision) return data;
  return { decision: status === 2 ? 'block' : 'allow', ...data };
}

async function executeToolCall(name, args = {}, ctx = {}) {
  const pkgRoot = ctx.pkgRoot || PKG_ROOT;
  const graphPath = ctx.graphPath || path.join(pkgRoot, '.team', 'context_graph.json');
  const playbooksDir = ctx.playbooksDir || path.join(pkgRoot, '.team', 'playbooks');

  switch (name) {
    case 'aios_route': {
      const result = routeTask(args.text || '', {
        domain: args.domain || undefined,
        preferLocalTtc: Boolean(args.preferLocalTtc),
        ttcBudget: args.ttcBudget || undefined,
        airGapped: Boolean(args.airGapped),
        vramGb: args.vramGb ?? undefined,
        routingPolicyPath: ctx.routingPolicyPath || undefined,
      });
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
    case 'aios_mask_pii': {
      const res = maskText(args.text || '', { customTerms: args.customTerms || [] });
      const safePayload = { maskedText: res.maskedText, stats: res.stats };
      return { content: [{ type: 'text', text: JSON.stringify(safePayload, null, 2) }], structuredContent: safePayload };
    }
    case 'aios_graph_query': {
      const res = await queryContextGraph(graphPath, args.query || '', {
        domain: args.domain || undefined,
        topK: args.topK ?? 5,
        includeSuperseded: Boolean(args.includeSuperseded),
      });
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], structuredContent: res };
    }
    case 'aios_playbook_render': {
      const res = renderPlaybookPrompt(playbooksDir, args.domain || 'DOM-B', { maxBullets: args.maxBullets ?? 15 });
      return { content: [{ type: 'text', text: res.markdown }], structuredContent: res };
    }
    case 'aios_kb_search': {
      // Mandatory KVKK masking over MCP boundary
      const res = await searchKbAsync(args.kbPath || ctx.kbPath || null, args.query || '', {
        limit: args.limit ?? 5,
        maskPii: true,
      });
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], structuredContent: res };
    }
    case 'aios_guard_output': {
      const res = runPythonGuardOutput(pkgRoot, args.text || '', args.source || 'mcp_tool_output');
      return {
        content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
        structuredContent: res,
        isError: res.decision === 'block',
      };
    }
    case 'aios_trust_verify_chain': {
      const telPath = args.telemetryPath || ctx.telemetryPath || path.join(pkgRoot, '.team', 'aios_telemetry.jsonl');
      const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'guardrail_engine.py'), [
        'verify-chain',
        '--telemetry',
        telPath,
        '--json',
      ]);
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: status !== 0 || data.valid === false,
      };
    }
    case 'aios_compliance_seal': {
      const targetFile = path.resolve(String(args.filePath || ''));
      const cliArgs = [
        '--seal',
        targetFile,
        '--risk-tier',
        String(args.riskTier || 'limited'),
        '--residency',
        String(args.residency || 'tier0-local'),
        '--domain',
        String(args.domain || 'DOM-B'),
      ];
      if (args.hitlApprover) {
        cliArgs.push('--hitl-approver', String(args.hitlApprover));
      }
      const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'trace_audit.py'), cliArgs);
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: status !== 0,
      };
    }
    case 'aios_mcp_audit': {
      const cliArgs = ['--json'];
      if (args.configPath) cliArgs.push('--config', path.resolve(String(args.configPath)));
      if (args.policyPath) cliArgs.push('--policy', path.resolve(String(args.policyPath)));
      if (args.descriptorsPath) cliArgs.push('--descriptors', path.resolve(String(args.descriptorsPath)));
      const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'mcp_security_audit.py'), cliArgs);
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: status !== 0 || data.verdict === 'BLOCKED',
      };
    }
    case 'aios_drift_check': {
      const cliArgs = ['check', '--action', String(args.action || ''), '--state', path.resolve(String(args.statePath || '')), '--json'];
      if (Array.isArray(args.paths) && args.paths.length > 0) {
        cliArgs.push('--paths', args.paths.join(','));
      }
      if (args.step !== undefined && args.step !== null) {
        cliArgs.push('--step', String(args.step));
      }
      const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'drift_guard.py'), cliArgs);
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: status !== 0 || Boolean(data.hitl_required),
      };
    }
    case 'aios_context_pack': {
      const cliArgs = ['--pack', '-', '--max-tokens', String(args.maxTokens ?? 6000), '--json'];
      if (args.goal) cliArgs.push('--goal', String(args.goal));
      const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'memory_compact.py'), cliArgs, String(args.text || ''));
      return {
        content: [{ type: 'text', text: data.packed_markdown || JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: status !== 0,
      };
    }
    case 'aios_harness_eval': {
      const cliArgs = ['--json'];
      if (args.suitePath) cliArgs.push('--suite', path.resolve(String(args.suitePath)));
      if (args.baselinePath) cliArgs.push('--baseline', path.resolve(String(args.baselinePath)));
      const { status, data } = runPythonJson(pkgRoot, path.join('scripts', 'harness_eval.py'), cliArgs);
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: status !== 0 || data.verdict !== 'PASS',
      };
    }
    case 'aios_a2a_verify': {
      const res = verifyExternalA2ACard(args.card, args.publicKeyPem, {
        expectedKid: args.expectedKid || null,
        pkgRoot,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
        structuredContent: res,
        isError: !res.valid,
      };
    }
    default:
      throw Object.assign(new Error(`Unknown MCP tool: ${name}`), { code: -32602 });
  }
}

export async function handleJsonRpcRequest(req, ctx = {}) {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0') {
    return { jsonrpc: '2.0', id: req?.id ?? null, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } };
  }

  const { id, method, params } = req;

  // Notifications have no `id` and expect no response
  if (method === 'notifications/initialized' || id === undefined) {
    return null;
  }

  try {
    const meta = (params && typeof params === 'object' && params._meta && typeof params._meta === 'object')
      ? params._meta
      : {};
    const requestedProto = meta['io.modelcontextprotocol/protocolVersion'] || params?.protocolVersion || MCP_PROTOCOL_VERSION;
    const serverInfo = {
      name: 'atillayalcin-ai-os',
      version: getPkgVersion(ctx.pkgRoot || PKG_ROOT),
    };

    // MCP 2026-07-28 Stateless Discovery (handshake-free)
    if (method === 'server/discover') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          requestedProtocolVersion: requestedProto,
          stateless: true,
          capabilities: {
            tools: { listChanged: false },
            statelessCore: true,
            explicitHandles: true,
          },
          serverInfo,
          tools: MCP_TOOLS,
          toolDescriptorHashes: computeToolDescriptorHashes(MCP_TOOLS),
        },
      };
    }

    // Legacy / backward-compatible initialize handshake
    if (method === 'initialize') {
      const supportedVersions = new Set(['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']);
      const requestedVersion = typeof params?.protocolVersion === 'string' ? params.protocolVersion.trim() : '';
      const negotiatedVersion = supportedVersions.has(requestedVersion) ? requestedVersion : MCP_PROTOCOL_VERSION;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: negotiatedVersion,
          stateless: true,
          capabilities: { tools: { listChanged: false }, statelessCore: true },
          serverInfo,
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: MCP_TOOLS,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': MCP_PROTOCOL_VERSION,
            stateless: true,
            toolDescriptorHashes: computeToolDescriptorHashes(MCP_TOOLS),
          },
        },
      };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const result = await executeToolCall(toolName, toolArgs, { ...ctx, requestMeta: meta });
      return {
        jsonrpc: '2.0',
        id,
        result: {
          ...result,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': MCP_PROTOCOL_VERSION,
            stateless: true,
            ...(meta.clientInfo ? { clientInfo: meta.clientInfo } : {}),
          },
        },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: err.code || -32000, message: err.message || 'Internal MCP server error' },
    };
  }
}

export function startStdioMcpServer(ctx = {}) {
  let buffer = Buffer.alloc(0);
  let useContentLength = false;

  const writeResponse = (obj) => {
    if (!obj) return;
    const json = JSON.stringify(obj);
    if (useContentLength) {
      const byteLen = Buffer.byteLength(json, 'utf8');
      process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
    } else {
      process.stdout.write(`${json}\n`);
    }
  };

  const processBuffer = async () => {
    while (buffer.length > 0) {
      const text = buffer.toString('utf8');
      if (text.startsWith('Content-Length:')) {
        useContentLength = true;
        const sepIdx = buffer.indexOf('\r\n\r\n');
        if (sepIdx === -1) return;
        const header = buffer.subarray(0, sepIdx).toString('utf8');
        const m = header.match(/Content-Length:\s*(\d+)/i);
        if (!m) {
          buffer = buffer.subarray(sepIdx + 4);
          continue;
        }
        const bodyLen = Number.parseInt(m[1], 10);
        const totalLen = sepIdx + 4 + bodyLen;
        if (buffer.length < totalLen) return;
        const bodyStr = buffer.subarray(sepIdx + 4, totalLen).toString('utf8');
        buffer = buffer.subarray(totalLen);
        try {
          const req = JSON.parse(bodyStr);
          writeResponse(await handleJsonRpcRequest(req, ctx));
        } catch (err) {
          writeResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } });
        }
      } else {
        const nlIdx = buffer.indexOf('\n');
        if (nlIdx === -1) return;
        const line = buffer.subarray(0, nlIdx).toString('utf8').trim();
        buffer = buffer.subarray(nlIdx + 1);
        if (!line) continue;
        try {
          const req = JSON.parse(line);
          writeResponse(await handleJsonRpcRequest(req, ctx));
        } catch (err) {
          writeResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } });
        }
      }
    }
  };

  process.stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    processBuffer().catch((err) => {
      process.stderr.write(`[MCP ERROR] ${err.message}\n`);
    });
  });
}
