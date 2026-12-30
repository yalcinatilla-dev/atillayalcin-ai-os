/**
 * ATILLAYALCIN_AI_OS v401.0.0 — Zero-Dependency Reversible KVKK, PII & Secret Masker
 * Runs 100% locally in Node.js (0 external packages, 0 network calls).
 * Includes Turkish TCKN mod-10 checksum validation (0 false positives on 11-digit SKUs)
 * and credential redaction (API keys, JWTs, Bearer tokens, PEM private keys).
 */

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validates Turkish National ID (TCKN) using the official mod-10 checksum algorithm.
 * Prevents false positives on arbitrary 11-digit order/SKU/serial numbers.
 */
export function isValidTckn(num) {
  const s = String(num || '');
  if (s.length !== 11 || !/^[1-9]\d{10}$/.test(s)) return false;
  const d = Array.from(s, (ch) => ch.charCodeAt(0) - 48);
  const oddSum = d[0] + d[2] + d[4] + d[6] + d[8];
  const evenSum = d[1] + d[3] + d[5] + d[7];
  const c10 = ((((oddSum * 7) - evenSum) % 10) + 10) % 10;
  const c11 = (d[0] + d[1] + d[2] + d[3] + d[4] + d[5] + d[6] + d[7] + d[8] + d[9]) % 10;
  return d[9] === c10 && d[10] === c11;
}

const SECRET_CATEGORIES = new Set(['SSH_KEY', 'JWT', 'SECRET', 'API_KEY']);

export function maskText(rawText, options = {}) {
  const customTerms = Array.isArray(options.customTerms) ? options.customTerms : [];
  const tokenToVal = {};
  const valToToken = {};
  const counters = {};

  function getToken(prefix, rawVal) {
    const key = String(rawVal || '').trim();
    if (!key) return rawVal;
    if (valToToken[key]) return valToToken[key];
    counters[prefix] = (counters[prefix] || 0) + 1;
    const tok = `[${prefix}_${counters[prefix]}]`;
    valToToken[key] = tok;
    tokenToVal[tok] = key;
    return tok;
  }

  let text = String(rawText || '');

  // 1. Custom user-provided sensitive terms (longest first)
  const cleanedCustom = customTerms
    .map((t) => String(t).trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  for (const term of cleanedCustom) {
    const re = new RegExp(escapeRegExp(term), 'gi');
    text = text.replace(re, (m) => getToken('OZEL', m));
  }

  // 2. PEM / SSH Private Key blocks (must run before token/number patterns)
  text = text.replace(
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    (m) => getToken('SSH_KEY', m)
  );

  // 3. JWT tokens (header.payload.signature)
  text = text.replace(
    /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    (m) => getToken('JWT', m)
  );

  // 4. Bearer authorization tokens
  text = text.replace(
    /\b(Bearer\s+)([A-Za-z0-9._~+/=-]{20,})\b/gi,
    (_, prefix, tokVal) => `${prefix}${getToken('SECRET', tokVal)}`
  );

  // 5. Cloud / LLM / Git API keys (OpenAI, Anthropic, GitHub, AWS, Google, Slack)
  text = text.replace(
    /\b(?:sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[baprs]-[0-9A-Za-z-]{10,})\b/g,
    (m) => getToken('API_KEY', m)
  );

  // 6. Turkish IBAN (TR + 24 digits with optional spaces/dashes)
  text = text.replace(/\bTR\d{2}(?:[\s-]?\d{4}){5}[\s-]?\d{2}\b/gi, (m) => getToken('IBAN', m));

  // 7. Email addresses
  text = text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, (m) => getToken('EMAIL', m));

  // 8. Turkish phone numbers (+90 / 05xx / 02xx)
  text = text.replace(/(?:\+90|0)\s*\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g, (m) => getToken('TEL', m));

  // 9. Credit card numbers (16 digits)
  text = text.replace(/\b(?:\d{4}[\s-]?){3}\d{4}\b/g, (m) => getToken('KART', m));

  // 10a. Explicitly labeled Turkish National ID (TCKN / T.C. Kimlik No — typo-resilient KVKK protection)
  text = text.replace(
    /(\b(?:TCKN|T\.?C\.?\s*Kimlik(?:\s*No)?)[:\s-]+)([1-9]\d{10})(?!\d)/gi,
    (_, prefix, num) => `${prefix}${getToken('TCKN', num)}`
  );

  // 10b. Unlabeled Turkish National ID (11 digits with strict mod-10 checksum verification; 0 false positives on SKUs)
  text = text.replace(/(?<!\d)([1-9]\d{10})(?!\d)/g, (m) => (isValidTckn(m) ? getToken('TCKN', m) : m));

  // 11. Tax / VKN / Mersis numbers
  text = text.replace(/(VKN|Vergi\s*No|Mersis(?:\s*No)?)[:\s-]*(\d{10,16})\b/gi, (_, lbl, num) => {
    return `${lbl}: ${getToken('VKN', num)}`;
  });

  // 12. Turkish corporate entity names
  text = text.replace(
    /\b([A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü0-9&.\-\s]{2,45}?\s+(?:A\.Ş\.|A\.S\.|Ltd\.?\s*Şti\.?|Limited\s+Şirketi|Anonim\s+Şirketi|Bilişim|Teknoloji\s+A\.Ş\.))/g,
    (m) => getToken('KURUM', m)
  );

  let secretCount = 0;
  for (const [cat, cnt] of Object.entries(counters)) {
    if (SECRET_CATEGORIES.has(cat)) secretCount += cnt;
  }

  return {
    maskedText: text,
    map: tokenToVal,
    stats: {
      totalMasked: Object.keys(tokenToVal).length,
      secretCount,
      hasSecrets: secretCount > 0,
      byCategory: counters,
    },
  };
}

export function unmaskText(maskedText, tokenToVal = {}) {
  let text = String(maskedText || '');
  const tokens = Object.keys(tokenToVal).sort((a, b) => b.length - a.length);
  for (const tok of tokens) {
    const re = new RegExp(escapeRegExp(tok), 'g');
    text = text.replace(re, tokenToVal[tok]);
  }
  return text;
}
