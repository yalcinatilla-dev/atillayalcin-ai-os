/**
 * ATILLAYALCIN_AI_OS v325.0.0 — Zero-Dependency Reversible KVKK / PII Masker
 * Runs 100% locally in Node.js (0 external packages, 0 network calls).
 */

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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

  // 2. Turkish IBAN (TR + 24 digits with optional spaces/dashes)
  text = text.replace(/\bTR\d{2}(?:[\s-]?\d{4}){5}[\s-]?\d{2}\b/gi, (m) => getToken('IBAN', m));

  // 3. Email addresses
  text = text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, (m) => getToken('EMAIL', m));

  // 4. Turkish phone numbers (+90 / 05xx / 02xx)
  text = text.replace(/(?:\+90|0)\s*\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g, (m) => getToken('TEL', m));

  // 5. Credit card numbers (16 digits)
  text = text.replace(/\b(?:\d{4}[\s-]?){3}\d{4}\b/g, (m) => getToken('KART', m));

  // 6. Turkish National ID (TCKN — 11 digits, not starting with 0)
  text = text.replace(/\b[1-9]\d{10}\b/g, (m) => getToken('TCKN', m));

  // 7. Tax / VKN / Mersis numbers
  text = text.replace(/(VKN|Vergi\s*No|Mersis(?:\s*No)?)[:\s-]*(\d{10,16})\b/gi, (_, lbl, num) => {
    return `${lbl}: ${getToken('VKN', num)}`;
  });

  // 8. Turkish corporate entity names
  text = text.replace(
    /\b([A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü0-9&.\-\s]{2,45}?\s+(?:A\.Ş\.|A\.S\.|Ltd\.?\s*Şti\.?|Limited\s+Şirketi|Anonim\s+Şirketi|Bilişim|Teknoloji\s+A\.Ş\.))/g,
    (m) => getToken('KURUM', m)
  );

  return {
    maskedText: text,
    map: tokenToVal,
    stats: {
      totalMasked: Object.keys(tokenToVal).length,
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
