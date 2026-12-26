/**
 * ATILLAYALCIN_AI_OS v325.0.0 — Local-First Gemini Drive Knowledge Pool Bridge
 * Zero runtime dependencies. 100% local filesystem reads (0 network calls).
 * Integrates with Google Drive Desktop sync (00 - Gemini Tum Sohbetler Indeksi.md + Sohbet_Arsivi/)
 * and optional KVKK/PII masking via lib/kvkk-masker.mjs.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { maskText } from './kvkk-masker.mjs';

export const INDEX_FILENAME = '00 - Gemini Tum Sohbetler Indeksi.md';
export const ARCHIVE_DIRNAME = 'Sohbet_Arsivi';

export function getDefaultKbCandidates() {
  const home = os.homedir();
  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(
      "G:\\Drive'ım\\Gemini",
      'G:\\My Drive\\Gemini',
      path.join(home, 'Google Drive', "Drive'ım", 'Gemini'),
      path.join(home, 'Google Drive', 'My Drive', 'Gemini')
    );
  } else {
    candidates.push(
      path.join(home, 'Library', 'CloudStorage', 'GoogleDrive', 'My Drive', 'Gemini'),
      path.join(home, 'Google Drive', 'My Drive', 'Gemini'),
      path.join(home, 'Google Drive', "Drive'ım", 'Gemini')
    );
  }
  return candidates;
}

export function resolveKbRoot(explicitPath = null) {
  if (explicitPath) {
    const resolved = path.resolve(explicitPath);
    return { root: resolved, source: 'flag:--kb', exists: fs.existsSync(resolved) };
  }
  if (process.env.AIOS_KB_PATH) {
    const resolved = path.resolve(process.env.AIOS_KB_PATH);
    return { root: resolved, source: 'env:AIOS_KB_PATH', exists: fs.existsSync(resolved) };
  }
  const candidates = getDefaultKbCandidates();
  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      return { root: cand, source: 'auto-detect', exists: true };
    }
  }
  return { root: candidates[0], source: 'default', exists: false };
}

export function normalizeTr(input) {
  return String(input || '')
    .normalize('NFC')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase();
}

export function foldAsciiTr(input) {
  return normalizeTr(input)
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u');
}

export function parseIndex(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);

  const meta = {
    lastUpdated: null,
    totalChats: null,
    matchedSidebar: null,
    renamedFiles: null,
    missingFromTakeout: null,
  };

  const entries = [];
  const rowRe = /^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|\s*\[([^\]]+)\]\(([^)]+)\)\s*\|\s*([^|]+?)\s*\|$/;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('- **Son Başlık Güncellemesi:**') || trimmed.startsWith('- **Son Baslik Guncellemesi:**')) {
      meta.lastUpdated = trimmed.split(':**')[1]?.trim() || null;
      continue;
    }
    if (trimmed.startsWith('- **Arşivdeki Toplam Sohbet:**') || trimmed.startsWith('- **Arsivdeki Toplam Sohbet:**')) {
      meta.totalChats = Number.parseInt(trimmed.split(':**')[1]?.trim() || '', 10) || null;
      continue;
    }
    if (trimmed.startsWith('- **Sol Menü Başlığıyla Eşleşen:**')) {
      meta.matchedSidebar = Number.parseInt(trimmed.split(':**')[1]?.trim() || '', 10) || null;
      continue;
    }
    if (trimmed.startsWith('- **Yeniden Adlandırılan Dosya:**')) {
      meta.renamedFiles = Number.parseInt(trimmed.split(':**')[1]?.trim() || '', 10) || null;
      continue;
    }
    if (trimmed.startsWith('- **Sol Menüde Olup Takeout Arşivinde Bulunmayan:**')) {
      meta.missingFromTakeout = Number.parseInt(trimmed.split(':**')[1]?.trim() || '', 10) || null;
      continue;
    }

    const m = trimmed.match(rowRe);
    if (m) {
      const relPath = m[7].trim().replace(/^`|`$/g, '');
      const idMatch = relPath.match(/\[([a-f0-9]{6,16})\]\.md$/i) || m[6].match(/\/app\/([a-f0-9]{8})/i);
      entries.push({
        rank: Number.parseInt(m[1], 10),
        firstDate: m[2].trim(),
        lastDate: m[3].trim(),
        turns: Number.parseInt(m[4], 10),
        title: m[5].trim(),
        url: m[6].trim(),
        relPath,
        id: idMatch ? idMatch[1].toLowerCase() : `row-${m[1]}`,
      });
    }
  }

  return { meta, entries };
}

function loadIndexEntries(kbRoot) {
  const indexPath = path.join(kbRoot, INDEX_FILENAME);
  if (fs.existsSync(indexPath)) {
    const raw = fs.readFileSync(indexPath, 'utf8');
    const parsed = parseIndex(raw);
    return { indexExists: true, indexPath, ...parsed };
  }

  // Fallback: synthesize entries from Sohbet_Arsivi directory if index is missing
  const archiveDir = path.join(kbRoot, ARCHIVE_DIRNAME);
  const entries = [];
  if (fs.existsSync(archiveDir)) {
    const files = fs.readdirSync(archiveDir).filter((f) => f.endsWith('.md')).sort();
    let rank = 1;
    for (const f of files) {
      const idMatch = f.match(/\[([a-f0-9]{6,16})\]\.md$/i);
      const dateMatch = f.match(/^(\d{4}-\d{2}-\d{2})\s*-\s*(.+?)(?:\s*\[[a-f0-9]+\])?\.md$/i);
      entries.push({
        rank: rank++,
        firstDate: dateMatch ? dateMatch[1] : '',
        lastDate: dateMatch ? dateMatch[1] : '',
        turns: 0,
        title: dateMatch ? dateMatch[2].trim() : f.replace(/\.md$/i, ''),
        url: '',
        relPath: `${ARCHIVE_DIRNAME}/${f}`,
        id: idMatch ? idMatch[1].toLowerCase() : `file-${rank}`,
      });
    }
  }
  return { indexExists: false, indexPath, meta: {}, entries };
}

function resolveEntryFile(kbRoot, relPath) {
  const direct = path.join(kbRoot, relPath);
  if (fs.existsSync(direct)) return direct;
  const alt = path.join(kbRoot, ARCHIVE_DIRNAME, path.basename(relPath));
  if (fs.existsSync(alt)) return alt;
  return direct;
}

export function getKbStatus(explicitPath = null) {
  const resolved = resolveKbRoot(explicitPath);
  const indexPath = path.join(resolved.root, INDEX_FILENAME);
  const archiveDir = path.join(resolved.root, ARCHIVE_DIRNAME);

  const indexExists = fs.existsSync(indexPath);
  const archiveExists = fs.existsSync(archiveDir);

  let archiveFileCount = 0;
  let totalBytes = 0;
  if (archiveExists) {
    for (const f of fs.readdirSync(archiveDir)) {
      if (!f.endsWith('.md')) continue;
      const full = path.join(archiveDir, f);
      const st = fs.statSync(full);
      if (st.isFile()) {
        archiveFileCount += 1;
        totalBytes += st.size;
      }
    }
  }

  let meta = {};
  let indexedCount = 0;
  if (indexExists) {
    const parsed = parseIndex(fs.readFileSync(indexPath, 'utf8'));
    meta = parsed.meta;
    indexedCount = parsed.entries.length;
  }

  return {
    root: resolved.root,
    source: resolved.source,
    exists: resolved.exists,
    ready: resolved.exists && (indexExists || archiveExists),
    indexPath,
    indexExists,
    archiveDir,
    archiveExists,
    indexedCount,
    archiveFileCount,
    totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    meta,
  };
}

export function listKbChats(explicitPath = null, options = {}) {
  const limit = Math.max(1, Number.parseInt(String(options.limit ?? 20), 10) || 20);
  const sort = options.sort || 'recent';
  const resolved = resolveKbRoot(explicitPath);
  if (!resolved.exists) {
    throw new Error(`Knowledge Pool dizini bulunamadi: ${resolved.root}`);
  }
  const { indexExists, meta, entries } = loadIndexEntries(resolved.root);
  const sorted = [...entries];

  if (sort === 'turns') {
    sorted.sort((a, b) => (b.turns || 0) - (a.turns || 0));
  } else if (sort === 'oldest') {
    sorted.sort((a, b) => String(a.firstDate).localeCompare(String(b.firstDate)));
  }

  return {
    root: resolved.root,
    indexExists,
    meta,
    total: entries.length,
    items: sorted.slice(0, limit),
  };
}

function countOccurrences(haystack, needle, cap = 8) {
  if (!needle) return 0;
  let count = 0;
  let pos = 0;
  while (count < cap) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    count += 1;
    pos = idx + needle.length;
  }
  return count;
}

function extractSnippets(rawText, terms, maxSnippets = 2) {
  const lines = String(rawText || '').split(/\r?\n/);
  const snippets = [];
  const seen = new Set();

  for (let i = 0; i < lines.length && snippets.length < maxSnippets; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('| ---') || line === '---') continue;
    const normLine = normalizeTr(line);
    const foldLine = foldAsciiTr(line);
    const matched = terms.some((t) => normLine.includes(t.norm) || foldLine.includes(t.fold));
    if (!matched) continue;

    let clean = line.replace(/\s+/g, ' ');
    if (clean.length > 200) {
      const firstHit = terms
        .map((t) => {
          const a = normLine.indexOf(t.norm);
          const b = foldLine.indexOf(t.fold);
          if (a !== -1 && b !== -1) return Math.min(a, b);
          return Math.max(a, b);
        })
        .filter((idx) => idx >= 0)
        .sort((a, b) => a - b)[0] || 0;
      const start = Math.max(0, firstHit - 60);
      clean = `${start > 0 ? '...' : ''}${clean.slice(start, start + 190).trim()}...`;
    }

    if (!seen.has(clean)) {
      seen.add(clean);
      snippets.push(clean);
    }
  }
  return snippets;
}

export function searchKb(explicitPath = null, query = '', options = {}) {
  const q = String(query || '').trim();
  if (!q) {
    throw new Error('Arama sorgusu bos olamaz.');
  }

  const limit = Math.max(1, Number.parseInt(String(options.limit ?? 10), 10) || 10);
  const titleOnly = Boolean(options.titleOnly);
  const maskPii = Boolean(options.maskPii);
  const customTerms = Array.isArray(options.customTerms) ? options.customTerms : [];

  const resolved = resolveKbRoot(explicitPath);
  if (!resolved.exists) {
    throw new Error(`Knowledge Pool dizini bulunamadi: ${resolved.root}`);
  }

  const { entries } = loadIndexEntries(resolved.root);
  const normPhrase = normalizeTr(q);
  const foldPhrase = foldAsciiTr(q);
  const rawTerms = q.split(/\s+/).map((t) => t.trim()).filter((t) => t.length >= 2);
  const terms = (rawTerms.length > 0 ? rawTerms : [q]).map((raw) => ({
    raw,
    norm: normalizeTr(raw),
    fold: foldAsciiTr(raw),
  }));

  const matches = [];
  let totalScanned = 0;

  for (const entry of entries) {
    totalScanned += 1;
    let score = 0;
    const normTitle = normalizeTr(entry.title);
    const foldTitle = foldAsciiTr(entry.title);

    if (normTitle.includes(normPhrase) || foldTitle.includes(foldPhrase)) {
      score += 100;
    }
    let titleHits = 0;
    for (const t of terms) {
      if (normTitle.includes(t.norm) || foldTitle.includes(t.fold)) {
        score += 25;
        titleHits += 1;
      }
    }

    let snippets = [];
    let bodyHits = 0;

    if (!titleOnly) {
      const fullPath = resolveEntryFile(resolved.root, entry.relPath);
      if (fs.existsSync(fullPath)) {
        const rawBody = fs.readFileSync(fullPath, 'utf8');
        const normBody = normalizeTr(rawBody);
        const foldBody = foldAsciiTr(rawBody);

        if (normBody.includes(normPhrase) || foldBody.includes(foldPhrase)) {
          score += 40;
          bodyHits += 1;
        }
        for (const t of terms) {
          const c = Math.max(countOccurrences(normBody, t.norm, 8), countOccurrences(foldBody, t.fold, 8));
          if (c > 0) {
            score += c * 4;
            bodyHits += c;
          }
        }
        if (score > 0) {
          snippets = extractSnippets(rawBody, terms, 2);
        }
      }
    }

    if (score > 0) {
      let outTitle = entry.title;
      let outSnippets = snippets;
      if (maskPii) {
        outTitle = maskText(outTitle, { customTerms }).maskedText;
        outSnippets = outSnippets.map((s) => maskText(s, { customTerms }).maskedText);
      }
      matches.push({
        score,
        id: entry.id,
        title: outTitle,
        firstDate: entry.firstDate,
        lastDate: entry.lastDate,
        turns: entry.turns,
        url: entry.url,
        relPath: entry.relPath,
        titleHits,
        bodyHits,
        snippets: outSnippets,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score || (b.turns || 0) - (a.turns || 0));

  return {
    root: resolved.root,
    query: q,
    titleOnly,
    masked: maskPii,
    totalScanned,
    totalMatches: matches.length,
    results: matches.slice(0, limit),
  };
}

export async function searchKbAsync(explicitPath = null, query = '', options = {}) {
  const q = String(query || '').trim();
  if (!q) {
    throw new Error('Arama sorgusu bos olamaz.');
  }
  const titleOnly = Boolean(options.titleOnly);
  if (titleOnly) {
    return searchKb(explicitPath, q, options);
  }

  const limit = Math.max(1, Number.parseInt(String(options.limit ?? 10), 10) || 10);
  const maskPii = Boolean(options.maskPii);
  const customTerms = Array.isArray(options.customTerms) ? options.customTerms : [];
  const concurrency = Math.max(1, Number.parseInt(String(options.concurrency ?? 16), 10) || 16);

  const resolved = resolveKbRoot(explicitPath);
  if (!resolved.exists) {
    throw new Error(`Knowledge Pool dizini bulunamadi: ${resolved.root}`);
  }

  const { entries } = loadIndexEntries(resolved.root);
  const normPhrase = normalizeTr(q);
  const foldPhrase = foldAsciiTr(q);
  const rawTerms = q.split(/\s+/).map((t) => t.trim()).filter((t) => t.length >= 2);
  const terms = (rawTerms.length > 0 ? rawTerms : [q]).map((raw) => ({
    raw,
    norm: normalizeTr(raw),
    fold: foldAsciiTr(raw),
  }));

  const matches = [];
  let cursor = 0;

  async function worker() {
    while (cursor < entries.length) {
      const entry = entries[cursor++];
      let score = 0;
      const normTitle = normalizeTr(entry.title);
      const foldTitle = foldAsciiTr(entry.title);

      if (normTitle.includes(normPhrase) || foldTitle.includes(foldPhrase)) {
        score += 100;
      }
      let titleHits = 0;
      for (const t of terms) {
        if (normTitle.includes(t.norm) || foldTitle.includes(t.fold)) {
          score += 25;
          titleHits += 1;
        }
      }

      let snippets = [];
      let bodyHits = 0;
      const fullPath = resolveEntryFile(resolved.root, entry.relPath);
      try {
        const rawBody = await fs.promises.readFile(fullPath, 'utf8');
        const normBody = normalizeTr(rawBody);
        const foldBody = foldAsciiTr(rawBody);

        if (normBody.includes(normPhrase) || foldBody.includes(foldPhrase)) {
          score += 40;
          bodyHits += 1;
        }
        for (const t of terms) {
          const c = Math.max(countOccurrences(normBody, t.norm, 8), countOccurrences(foldBody, t.fold, 8));
          if (c > 0) {
            score += c * 4;
            bodyHits += c;
          }
        }
        if (score > 0) {
          snippets = extractSnippets(rawBody, terms, 2);
        }
      } catch {
        // Skip unreadable/missing individual file
      }

      if (score > 0) {
        let outTitle = entry.title;
        let outSnippets = snippets;
        if (maskPii) {
          outTitle = maskText(outTitle, { customTerms }).maskedText;
          outSnippets = outSnippets.map((s) => maskText(s, { customTerms }).maskedText);
        }
        matches.push({
          score,
          id: entry.id,
          title: outTitle,
          firstDate: entry.firstDate,
          lastDate: entry.lastDate,
          turns: entry.turns,
          url: entry.url,
          relPath: entry.relPath,
          titleHits,
          bodyHits,
          snippets: outSnippets,
        });
      }
    }
  }

  const workerCount = Math.min(concurrency, Math.max(1, entries.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  matches.sort((a, b) => b.score - a.score || (b.turns || 0) - (a.turns || 0));

  return {
    root: resolved.root,
    query: q,
    titleOnly: false,
    masked: maskPii,
    totalScanned: entries.length,
    totalMatches: matches.length,
    results: matches.slice(0, limit),
  };
}

function sliceTailTurns(rawContent, tailCount) {
  const text = String(rawContent || '');
  const lines = text.split(/\r?\n/);
  const turnStarts = [];

  for (let i = 0; i < lines.length; i++) {
    if (/^##\s+(?:Tur\s+\d+|Turn\s+\d+|\d{4}-\d{2}-\d{2})/i.test(lines[i])) {
      turnStarts.push(i);
    }
  }

  if (turnStarts.length <= tailCount) {
    return text;
  }

  const headerLines = lines.slice(0, turnStarts[0]);
  const keptStart = turnStarts[turnStarts.length - tailCount];
  const keptLines = lines.slice(keptStart);
  const skipped = turnStarts.length - tailCount;

  return [
    ...headerLines,
    `> *[ATILLAYALCIN_AI_OS KB] Onceki ${skipped} tur atlandi (--tail ${tailCount}).*`,
    '',
    ...keptLines,
  ].join('\n');
}

export function readKbChat(explicitPath = null, idOrQuery = '', options = {}) {
  const target = String(idOrQuery || '').trim();
  if (!target) {
    throw new Error('Okunacak sohbet ID, dosya adi veya baslik belirtilmelidir.');
  }

  const tail = Number.parseInt(String(options.tail ?? 0), 10) || 0;
  const maxChars = Number.parseInt(String(options.maxChars ?? 24000), 10) || 24000;
  const maskPii = Boolean(options.maskPii);
  const customTerms = Array.isArray(options.customTerms) ? options.customTerms : [];

  const resolved = resolveKbRoot(explicitPath);
  if (!resolved.exists) {
    throw new Error(`Knowledge Pool dizini bulunamadi: ${resolved.root}`);
  }

  const { entries } = loadIndexEntries(resolved.root);
  const normTarget = normalizeTr(target);
  const foldTarget = foldAsciiTr(target);

  let matched = entries.find((e) => e.id.toLowerCase() === normTarget)
    || entries.find((e) => e.url && e.url.toLowerCase().includes(normTarget))
    || entries.find((e) => normalizeTr(path.basename(e.relPath)) === normTarget)
    || entries.find((e) => normalizeTr(e.title) === normTarget || foldAsciiTr(e.title) === foldTarget)
    || entries.find((e) => normalizeTr(e.title).includes(normTarget) || foldAsciiTr(e.title).includes(foldTarget));

  if (!matched) {
    throw new Error(`Eslesen sohbet bulunamadi: "${target}"`);
  }

  const filePath = resolveEntryFile(resolved.root, matched.relPath);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Sohbet arsiv dosyasi diskte bulunamadi: ${filePath}`);
  }

  let content = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  if (tail > 0) {
    content = sliceTailTurns(content, tail);
  }

  const totalChars = content.length;
  let truncated = false;
  if (maxChars > 0 && content.length > maxChars) {
    content = `${content.slice(0, maxChars)}\n\n[TRUNCATED: Toplam ${totalChars} karakterin ilk ${maxChars} karakteri gosterildi. Son turlar icin --tail N kullanin.]`;
    truncated = true;
  }

  let maskStats = null;
  if (maskPii) {
    const masked = maskText(content, { customTerms });
    content = masked.maskedText;
    maskStats = masked.stats;
  }

  return {
    root: resolved.root,
    entry: matched,
    filePath,
    totalChars,
    truncated,
    masked: maskPii,
    maskStats,
    content,
  };
}
