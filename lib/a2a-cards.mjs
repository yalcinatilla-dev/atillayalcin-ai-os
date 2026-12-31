/**
 * ATILLAYALCIN_AI_OS v410.0.0 — Linux Foundation AAIF Agent2Agent (A2A) Agent Cards
 * Publishes scoped capability cards for external agent discovery without exposing
 * internal system prompts, private Drive KB data, or local credentials.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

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
    description: 'Prompt/context engineering, RAG auditing, Eval-Driven Development (EDD) packs, and local Ollama Model Arena benchmarks.',
    skills: ['prompt-eval', 'rag-audit', 'eval-builder', 'model-arena'],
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
    security: {
      zeroTrustS04: true,
      kvkkReversibleMasking: true,
      owaspAgenticGuards: ['ASI01', 'ASI02', 'ASI03', 'ASI04', 'ASI05'],
      complianceFrameworks: ['EU-AI-Act-2024/1689', 'KVKK-Art-11'],
      hashChainedTelemetry: true,
      runtimeDriftGuard: true,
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
    security: manifest.security,
    agent: target,
  };
}
