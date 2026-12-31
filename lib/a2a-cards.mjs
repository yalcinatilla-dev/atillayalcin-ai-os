/**
 * ATILLAYALCIN_AI_OS v410.0.0 — Linux Foundation AAIF Agent2Agent (A2A) Agent Cards
 * Publishes scoped capability cards for external agent discovery without exposing
 * internal system prompts, private Drive KB data, or local credentials.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

function canonicalJson(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonicalJson).join(',')}]`;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const norm = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  return Buffer.from(norm + pad, 'base64');
}

function loadBlockedEgressDomains(pkgRoot = PKG_ROOT) {
  const policyPath = path.join(pkgRoot, 'policies', 'mcp_allowlist.json');
  if (!fs.existsSync(policyPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(policyPath, 'utf8'));
    return Array.isArray(parsed.egress_blocked_domains)
      ? parsed.egress_blocked_domains.map((d) => String(d).toLowerCase().replace(/^\.+/, ''))
      : [];
  } catch {
    return [];
  }
}

const SPECIALIST_CATALOG = [
  {
    id: 'orchestrator',
    name: 'ATILLAYALCIN_AI_OS Sovereign Orchestrator',
    domain: 'S99/S100',
    description: '2-stage deterministic router, policy-driven TCO/TTC dispatcher, and human-approval governance coordinator.',
    skills: ['full-audit', 'adr-log', 'adr-seal', 'memory-compact', 'kb-search'],
    privacyTier: 'tier0-aware',
    readOnly: false,
  },
  {
    id: 'critic',
    name: 'Cross-Model Zero-Trust Critic',
    domain: 'ZERO-TRUST-GATE',
    description: 'Read-only Anti-Confirmation, Red-Team, and S04 hallucination auditor (edit: deny, zero simulation).',
    skills: ['devil', 'red-team', 'audit', 'trace-audit'],
    privacyTier: 'tier0-local-critic',
    readOnly: true,
  },
  {
    id: 'dom-a-analyst',
    name: 'DOM-A Forensic & First-Principles Analyst',
    domain: 'DOM-A',
    description: 'Deep forensic analysis, root-cause decomposition, steelmanning, and logic verification.',
    skills: ['devil', 'risk', 'tradeoff', 'trace-audit'],
    privacyTier: 'tier0-aware',
    readOnly: false,
  },
  {
    id: 'dom-b-strategist',
    name: 'DOM-B Enterprise BoM & TCO Strategist',
    domain: 'DOM-B',
    description: '3-5 year CAPEX/OPEX TCO modeling, field-deployable BoM validation, and vendor lock-in disruption.',
    skills: ['bom', 'tco', 'tradeoff', 'audit', 'deal-desk'],
    privacyTier: 'tier0-aware',
    readOnly: false,
  },
  {
    id: 'dom-c-ops',
    name: 'DOM-C Delivery & Operations Governor',
    domain: 'DOM-C',
    description: 'PRD specification, operational risk matrices, runbook governance, and execution checklists.',
    skills: ['prd', 'risk', 'adr-log'],
    privacyTier: 'tier1-local-default',
    readOnly: false,
  },
  {
    id: 'dom-d-sales-rfp',
    name: 'DOM-D RFP Shredder & Enterprise Deal-Desk',
    domain: 'DOM-D',
    description: 'Zero-exfiltration RFQ/RFP shredding, spec-lock trap detection, MEDDPICC scoring, and BATNA negotiation matrices.',
    skills: ['rfp-shred', 'meddpicc', 'batna-matrix', 'deal-desk'],
    privacyTier: 'tier0-strict-local',
    readOnly: false,
  },
  {
    id: 'dom-e-infra-sec',
    name: 'DOM-E Infrastructure & Zero-Trust Security Architect',
    domain: 'DOM-E',
    description: '10-dimensional architecture review, STRIDE threat modeling, Zero-Trust segmentation, and OWASP Agentic defense.',
    skills: ['arch-review', 'threat-model', 'zero-trust', 'red-team', 'mcp-audit', 'drift-guard'],
    privacyTier: 'tier0-aware',
    readOnly: false,
  },
  {
    id: 'dom-f-ai-eng',
    name: 'DOM-F AI Engineering & Eval Specialist',
    domain: 'DOM-F',
    description: 'Prompt/context engineering, RAG auditing, Agent Harness evaluation, Eval-Driven Development (EDD) packs, and local Ollama Model Arena benchmarks.',
    skills: ['prompt-eval', 'rag-audit', 'eval-builder', 'model-arena', 'harness-eval'],
    privacyTier: 'tier1-local-default',
    readOnly: false,
  },
  {
    id: 'dom-g-exec-fin',
    name: 'DOM-G Executive Finance & Board Strategist',
    domain: 'DOM-G',
    description: 'C-level ROI narratives, board decision decks, and 90-day enterprise GTM playbooks.',
    skills: ['board-deck', 'exec-deck', 'gtm-play'],
    privacyTier: 'tier0-aware',
    readOnly: false,
  },
  {
    id: 'dom-h-clarity',
    name: 'DOM-H Executive Clarity & Context Distiller',
    domain: 'DOM-H',
    description: 'Anti-jargon synthesis, structured memory compaction, and high-signal executive summaries.',
    skills: ['memory-compact', 'kb-search'],
    privacyTier: 'tier1-local-default',
    readOnly: false,
  },
];

export function buildA2AAgentCards(pkgRoot = PKG_ROOT) {
  let version = '410.0.0';
  try {
    version = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8')).version || version;
  } catch {
    // default fallback
  }

  return {
    schema_version: version,
    protocol: 'a2a/1.0',
    standard: 'Linux Foundation AAIF Agent2Agent',
    provider: {
      organization: 'ATILLAYALCIN_AI_OS',
      url: 'https://www.atillayalcin.ai',
    },
    transports: {
      mcp_stdio: 'npx atillayalcin-ai-os mcp-serve',
      cli: 'npx atillayalcin-ai-os',
    },
    supportedInterfaces: [
      {
        protocolBinding: 'MCP_STDIO',
        url: 'npx atillayalcin-ai-os mcp-serve',
        protocolVersion: '2026-07-28',
      },
      {
        protocolBinding: 'CLI',
        url: 'npx atillayalcin-ai-os',
      },
    ],
    security: {
      zeroTrustS04: true,
      kvkkReversibleMasking: true,
      owaspAgenticGuards: ['ASI01', 'ASI02', 'ASI03', 'ASI04', 'ASI05'],
      complianceFrameworks: ['EU-AI-Act-2024/1689', 'KVKK-Art-11'],
      hashChainedTelemetry: true,
      runtimeDriftGuard: true,
      a2aJwsVerification: {
        scope: 'external-peers-only',
        internalDomBypass: true,
        algorithm: 'EdDSA',
      },
      promptExposure: 'none',
    },
    agents: SPECIALIST_CATALOG.map((agent) => ({
      id: agent.id,
      name: agent.name,
      version,
      domain: agent.domain,
      description: agent.description,
      capabilities: {
        streaming: false,
        statefulContextGraph: true,
        acePlaybooks: true,
        localTestTimeCompute: true,
        readOnly: agent.readOnly,
      },
      defaultInputModes: ['text/plain', 'application/json'],
      defaultOutputModes: ['text/markdown', 'application/json'],
      privacyTier: agent.privacyTier,
      skills: agent.skills.map((s) => ({
        id: `aios-${s}`,
        command: `/${s}`,
      })),
    })),
  };
}

export function getA2AAgentCard(pkgRoot = PKG_ROOT, agentId = null) {
  const manifest = buildA2AAgentCards(pkgRoot);
  if (!agentId) return manifest;
  const target = manifest.agents.find((a) => a.id === agentId || a.domain.toLowerCase() === String(agentId).toLowerCase());
  if (!target) {
    throw new Error(`A2A agent card not found: ${agentId}`);
  }
  return {
    schema_version: manifest.schema_version,
    protocol: manifest.protocol,
    provider: manifest.provider,
    transports: manifest.transports,
    supportedInterfaces: manifest.supportedInterfaces,
    security: manifest.security,
    agent: target,
  };
}

/**
 * Generate a zero-dependency Ed25519 keypair (PEM) for signing/verifying external A2A v1.0 Agent Cards.
 */
export function generateA2AKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return { algorithm: 'EdDSA', publicKeyPem: publicKey, privateKeyPem: privateKey };
}

/**
 * Sign an A2A v1.0 Agent Card manifest or single-agent card using RFC 7515 JWS (EdDSA).
 * Note: Intended strictly for external 3rd-party peer federation; internal local DOM-A..DOM-H
 * delegation bypasses JWS to preserve zero latency.
 */
export function signA2ACard(cardObj, privateKeyPem, options = {}) {
  if (!cardObj || typeof cardObj !== 'object') {
    throw new Error('signA2ACard requires a valid Agent Card JSON object.');
  }
  const kid = String(options.kid || 'aios-a2a-ed25519-v1');
  const { signatures: _omit, ...unsignedBody } = cardObj;
  const protectedHeader = {
    alg: 'EdDSA',
    typ: 'a2a-agent-card+jws',
    kid,
    iat: Math.floor(Date.now() / 1000),
    scope: 'external-peers-only',
  };
  const protectedB64 = base64UrlEncode(canonicalJson(protectedHeader));
  const payloadB64 = base64UrlEncode(canonicalJson(unsignedBody));
  const signingInput = Buffer.from(`${protectedB64}.${payloadB64}`, 'utf8');
  const sigBuf = crypto.sign(null, signingInput, privateKeyPem);
  const sigB64 = base64UrlEncode(sigBuf);

  return {
    ...unsignedBody,
    signatures: [
      {
        protected: protectedB64,
        signature: sigB64,
        header: { kid, alg: 'EdDSA', scope: 'external-peers-only' },
      },
    ],
  };
}

/**
 * Verify an EXTERNAL 3rd-party A2A v1.0 Agent Card (schema, supportedInterfaces egress safety,
 * promptExposure, and EdDSA JWS signature). Local DOM-A..DOM-H internal calls do NOT require this.
 */
export function verifyExternalA2ACard(cardObj, publicKeyPem = null, options = {}) {
  const errors = [];
  const requireSignature = options.requireSignature !== false;
  const expectedKid = options.expectedKid || null;
  const blockedDomains = options.blockedDomains || loadBlockedEgressDomains(options.pkgRoot || PKG_ROOT);

  if (!cardObj || typeof cardObj !== 'object') {
    return {
      valid: false,
      verdict: 'BLOCKED',
      scope: 'external-peers-only',
      internalDomBypass: true,
      signatureValid: false,
      errors: [{ code: 'A2A_INVALID_CARD', detail: 'Agent Card must be a JSON object.' }],
    };
  }

  // 1. A2A v1.0 schema checks
  if (cardObj.protocol !== 'a2a/1.0') {
    errors.push({ code: 'A2A_PROTOCOL_MISMATCH', detail: `Expected protocol 'a2a/1.0', got '${cardObj.protocol}'.` });
  }
  const hasInterfaces = Array.isArray(cardObj.supportedInterfaces) && cardObj.supportedInterfaces.length > 0;
  if (!hasInterfaces) {
    errors.push({ code: 'A2A_MISSING_SUPPORTED_INTERFACES', detail: 'A2A v1.0 external card must declare non-empty supportedInterfaces[].' });
  }
  const hasAgents = (Array.isArray(cardObj.agents) && cardObj.agents.length > 0) || Boolean(cardObj.agent && cardObj.agent.id);
  if (!hasAgents) {
    errors.push({ code: 'A2A_MISSING_AGENT_DEFINITION', detail: 'Agent Card must define agents[] or agent.' });
  }
  if ((cardObj.security || {}).promptExposure && cardObj.security.promptExposure !== 'none') {
    errors.push({ code: 'A2A_UNSAFE_PROMPT_EXPOSURE', detail: `External peer exposes prompts (${cardObj.security.promptExposure}).` });
  }

  // 2. supportedInterfaces egress domain safety check
  if (hasInterfaces && blockedDomains.length > 0) {
    for (const iface of cardObj.supportedInterfaces) {
      const urlStr = String(iface?.url || '');
      if (/^https?:\/\//i.test(urlStr)) {
        try {
          const host = new URL(urlStr).hostname.toLowerCase();
          for (const bd of blockedDomains) {
            if (host === bd || host.endsWith(`.${bd}`)) {
              errors.push({
                code: 'A2A_BLOCKED_EGRESS_INTERFACE',
                detail: `External Agent Card interface points to blocked exfiltration domain '${host}'.`,
              });
            }
          }
        } catch {
          errors.push({ code: 'A2A_INVALID_INTERFACE_URL', detail: `Malformed interface URL: ${urlStr}` });
        }
      }
    }
  }

  // 3. Cryptographic JWS EdDSA verification
  let signatureValid = false;
  let verifiedKid = null;
  let verifiedAlg = null;
  const sigs = Array.isArray(cardObj.signatures) ? cardObj.signatures : [];

  if (requireSignature) {
    if (sigs.length === 0) {
      errors.push({ code: 'A2A_MISSING_JWS_SIGNATURE', detail: 'External Agent Card has no JWS signatures[].' });
    } else if (!publicKeyPem) {
      errors.push({ code: 'A2A_MISSING_PUBLIC_KEY', detail: 'Public key PEM is required to verify external Agent Card JWS signature.' });
    } else {
      const { signatures: _omit, ...unsignedBody } = cardObj;
      const payloadB64 = base64UrlEncode(canonicalJson(unsignedBody));

      for (const entry of sigs) {
        try {
          const protectedB64 = String(entry.protected || '');
          const sigB64 = String(entry.signature || '');
          const header = JSON.parse(base64UrlDecode(protectedB64).toString('utf8'));
          if (header.alg !== 'EdDSA') {
            errors.push({ code: 'A2A_UNSUPPORTED_JWS_ALG', detail: `Unsupported JWS alg '${header.alg}'; only EdDSA is allowed.` });
            continue;
          }
          if (expectedKid && header.kid !== expectedKid) {
            errors.push({ code: 'A2A_KID_MISMATCH', detail: `Expected kid '${expectedKid}', got '${header.kid}'.` });
            continue;
          }
          const signingInput = Buffer.from(`${protectedB64}.${payloadB64}`, 'utf8');
          const sigBuf = base64UrlDecode(sigB64);
          const ok = crypto.verify(null, signingInput, publicKeyPem, sigBuf);
          if (ok) {
            signatureValid = true;
            verifiedKid = header.kid || null;
            verifiedAlg = header.alg;
            break;
          }
        } catch (err) {
          errors.push({ code: 'A2A_JWS_PARSE_ERROR', detail: err.message });
        }
      }

      if (!signatureValid && !errors.some((e) => e.code.startsWith('A2A_'))) {
        errors.push({ code: 'A2A_INVALID_JWS_SIGNATURE', detail: 'JWS EdDSA signature verification failed (payload tampered or wrong public key).' });
      } else if (!signatureValid && !errors.some((e) => e.code === 'A2A_INVALID_JWS_SIGNATURE' || e.code === 'A2A_KID_MISMATCH' || e.code === 'A2A_UNSUPPORTED_JWS_ALG')) {
        errors.push({ code: 'A2A_INVALID_JWS_SIGNATURE', detail: 'JWS EdDSA signature verification failed (payload tampered or wrong public key).' });
      }
    }
  }

  const valid = errors.length === 0 && (!requireSignature || signatureValid);
  return {
    schema_version: '510.0.0',
    valid,
    verdict: valid ? 'TRUSTED_EXTERNAL_PEER' : 'BLOCKED',
    scope: 'external-peers-only',
    internalDomBypass: true,
    signatureValid,
    kid: verifiedKid,
    alg: verifiedAlg,
    interfaceCount: hasInterfaces ? cardObj.supportedInterfaces.length : 0,
    errors,
  };
}
