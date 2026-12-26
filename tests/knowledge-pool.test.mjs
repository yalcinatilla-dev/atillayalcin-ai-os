import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  INDEX_FILENAME,
  ARCHIVE_DIRNAME,
  getKbStatus,
  listKbChats,
  searchKb,
  readKbChat,
} from '../lib/knowledge-pool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bin', 'cli.mjs');

function createFixtureKb() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aios-kb-test-'));
  const archiveDir = path.join(root, ARCHIVE_DIRNAME);
  fs.mkdirSync(archiveDir, { recursive: true });

  const indexMd = `# 00 - Gemini Tüm Sohbetler Ana İndeksi

- **Son Başlık Güncellemesi:** 2026-12-23 20:24 UTC
- **Arşivdeki Toplam Sohbet:** 2
- **Sol Menü Başlığıyla Eşleşen:** 2
- **Yeniden Adlandırılan Dosya:** 1
- **Sol Menüde Olup Takeout Arşivinde Bulunmayan:** 0

| # | İlk Tarih | Son Tarih | Tur | Sohbet Başlığı | Dosya Adı |
| --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-13 | 2026-12-23 | 580 | [ATILLAYALCIN_AI_OS OpenCode-Team](#ea1c75eac54faed5) | \`Sohbet_Arsivi/2026-12-13 - ATILLAYALCIN_AI_OS OpenCode-Team [ea1c75ea].md\` |
| 2 | 2026-12-09 | 2026-12-09 | 3 | [SIEM Şartname Stratejisi](#b0a013718fb6d84b) | \`Sohbet_Arsivi/2026-12-09 - SIEM Şartname Stratejisi [b0a01371].md\` |
`;

  const chat1 = `# ATILLAYALCIN_AI_OS OpenCode-Team

## Tur 1 (2026-12-13)
Kullanici: OpenCode 2.x multi-agent mimarisinde qwen3.5:9b ve gemma4:12b kullanacagiz.

## Tur 2 (2026-12-20)
Kullanici: Cross-Model Critic icin Zero-Simulation kilidi ekleyelim.

## Tur 3 (2026-12-23)
Kullanici: Yerel Google Drive bilgi havuzunu CLI ile baglayalim.
`;

  const chat2 = `# SIEM Şartname Stratejisi

## Tur 1 (2026-12-09)
Tedarikci: Anadolu Veri Bilisim A.S. IBAN: TR33 0006 1005 1978 6457 8413 26 TCKN: 24681357910 E-posta: teklif@anadolu.com.tr
Konu: SIEM ihalesi icin otomatik yenileme ve egress cikis ucreti tuzaklari incelendi.
`;

  fs.writeFileSync(path.join(root, INDEX_FILENAME), indexMd, 'utf8');
  fs.writeFileSync(
    path.join(archiveDir, '2026-12-13 - ATILLAYALCIN_AI_OS OpenCode-Team [ea1c75ea].md'),
    chat1,
    'utf8'
  );
  fs.writeFileSync(
    path.join(archiveDir, '2026-12-09 - SIEM Şartname Stratejisi [b0a01371].md'),
    chat2,
    'utf8'
  );

  return root;
}

test('Knowledge Pool status, list, Turkish-aware search, tail read, and KVKK masking', () => {
  const kbRoot = createFixtureKb();
  try {
    const status = getKbStatus(kbRoot);
    assert.equal(status.ready, true);
    assert.equal(status.indexedCount, 2);
    assert.equal(status.archiveFileCount, 2);
    assert.equal(status.meta.matchedSidebar, 2);

    const listed = listKbChats(kbRoot, { limit: 5, sort: 'turns' });
    assert.equal(listed.items[0].id, 'ea1c75ea');
    assert.equal(listed.items[0].turns, 580);

    // Turkish ASCII-folded search ("sartname" matches "Şartname")
    const trSearch = searchKb(kbRoot, 'sartname', { maskPii: true });
    assert.equal(trSearch.totalMatches, 1);
    assert.equal(trSearch.results[0].id, 'b0a01371');
    assert.doesNotMatch(trSearch.results[0].snippets.join('\n'), /24681357910/);

    // Read with --tail 1 keeps header + last turn only
    const tailRead = readKbChat(kbRoot, 'ea1c75ea', { tail: 1 });
    assert.match(tailRead.content, /Onceki 2 tur atlandi/);
    assert.match(tailRead.content, /Yerel Google Drive bilgi havuzunu CLI ile baglayalim/);
    assert.doesNotMatch(tailRead.content, /qwen3\.5:9b/);

    // Read with KVKK masking hides IBAN/TCKN/Email
    const maskedRead = readKbChat(kbRoot, 'b0a01371', { maskPii: true });
    assert.equal(maskedRead.masked, true);
    assert.ok(maskedRead.maskStats.totalMasked >= 3);
    assert.doesNotMatch(maskedRead.content, /TR33 0006/);
    assert.doesNotMatch(maskedRead.content, /24681357910/);
    assert.doesNotMatch(maskedRead.content, /teklif@anadolu\.com\.tr/);
    assert.match(maskedRead.content, /\[IBAN_1\]/);
    assert.match(maskedRead.content, /\[TCKN_1\]/);
    assert.match(maskedRead.content, /\[EMAIL_1\]/);
  } finally {
    fs.rmSync(kbRoot, { recursive: true, force: true });
  }
});

test('CLI kb status, list, search, and read work end-to-end with --kb and --mask', () => {
  const kbRoot = createFixtureKb();
  try {
    const statusOut = execFileSync(process.execPath, [CLI, 'kb', 'status', '--kb', kbRoot], { encoding: 'utf8' });
    assert.match(statusOut, /\[OK\] Hazir/);
    assert.match(statusOut, /2 sohbet/);

    const searchOut = execFileSync(
      process.execPath,
      [CLI, 'kb', 'search', 'Cross-Model Critic', '--kb', kbRoot, '--json'],
      { encoding: 'utf8' }
    );
    const parsedSearch = JSON.parse(searchOut);
    assert.equal(parsedSearch.totalMatches, 1);
    assert.equal(parsedSearch.results[0].id, 'ea1c75ea');

    const readOut = execFileSync(
      process.execPath,
      [CLI, 'kb', 'read', 'b0a01371', '--kb', kbRoot, '--mask'],
      { encoding: 'utf8' }
    );
    assert.match(readOut, /KVKK maskeli/);
    assert.doesNotMatch(readOut, /24681357910/);
    assert.match(readOut, /\[TCKN_1\]/);
  } finally {
    fs.rmSync(kbRoot, { recursive: true, force: true });
  }
});
