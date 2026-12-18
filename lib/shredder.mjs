/**
 * ATILLAYALCIN_AI_OS v325.0.0 — Local Zero-Exfiltration Tender/Contract Shredder
 * Supports TXT, MD, CSV, JSON, and native PDF text streams (0 npm dependencies).
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { maskText } from './kvkk-masker.mjs';

function decodePdfLiteral(str) {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractPdfOperators(chunk) {
  const parts = [];
  // Match simple Tj strings: (hello) Tj
  const tjRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let m;
  while ((m = tjRe.exec(chunk)) !== null) {
    parts.push(decodePdfLiteral(m[1]));
  }
  // Match TJ arrays: [(he) -10 (llo)] TJ
  const tjArrRe = /\[([^\]]+)\]\s*TJ/g;
  while ((m = tjArrRe.exec(chunk)) !== null) {
    const inner = m[1];
    const strRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let sm;
    let line = '';
    while ((sm = strRe.exec(inner)) !== null) {
      line += decodePdfLiteral(sm[1]);
    }
    if (line.trim()) parts.push(line);
  }
  return parts.join(' ');
}

export function extractTextFromPdfBuffer(buf) {
  const raw = buf.toString('latin1');
  const extracted = [];
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m;

  while ((m = streamRe.exec(raw)) !== null) {
    const streamBytes = Buffer.from(m[1], 'latin1');
    let decoded = null;
    try {
      decoded = zlib.inflateSync(streamBytes).toString('latin1');
    } catch {
      decoded = m[1];
    }
    const text = extractPdfOperators(decoded);
    if (text.trim()) extracted.push(text.trim());
  }

  if (extracted.length === 0) {
    const fallback = extractPdfOperators(raw);
    if (fallback.trim()) extracted.push(fallback.trim());
  }

  return extracted.join('\n').replace(/\s{2,}/g, ' ').trim();
}

export function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const buf = fs.readFileSync(filePath);
  if (ext === '.pdf') {
    const text = extractTextFromPdfBuffer(buf);
    return {
      text,
      format: 'pdf',
      warning: text.length < 20
        ? 'PDF metin akisi bos veya taranmis goruntu (OCR gerekli). Lutfen metin tabanli PDF veya TXT/MD kullanin.'
        : null,
    };
  }
  return {
    text: buf.toString('utf8'),
    format: ext.replace('.', '') || 'txt',
    warning: null,
  };
}

const TRAP_RULES = [
  {
    id: 'T01-UPLIFT',
    title: 'Yıllık Fiyat Artış / Enflasyon Tuzağı (Annual Uplift)',
    weight: 18,
    re: /(yıllık\s*%?\s*\d+|%\s*(?:1[0-9]|[2-9]\d)\s*(?:artış|zam|uplift)|annual\s+(?:uplift|increase|escalation)|CPI\s*\+)/i,
    redline: 'Yıllık fiyat artışını en fazla %4–%6 CPI tavanına sabitleyin; 2. ve 3. yıl yenileme fiyatlarını sözleşme ekinde dondurun.',
  },
  {
    id: 'T02-AUTORENEW',
    title: 'Sessiz Otomatik Yenileme (Auto-Renewal Lock)',
    weight: 16,
    re: /(otomatik\s+yenile|auto[\s-]?renew|90\s*gün\s*önce|60\s*gün\s*ihbar|evergreen\s+clause)/i,
    redline: 'Otomatik yenileme maddesini kaldırın; yenilemeyi açık yazılı onaya (opt-in) ve en fazla 30 gün bildirim süresine bağlayın.',
  },
  {
    id: 'T03-LOCKIN',
    title: 'Tedarikçi Kilitlenmesi & Veri Çıkış Maliyeti (Vendor Lock-in / Egress)',
    weight: 18,
    re: /(lock[\s-]?in|egress|çıkış\s+ücret|özel\s+format|proprietary|veri\s+taşınabilirli|münhasır)/i,
    redline: 'Sözleşme bitiminde tüm verilerin açık formatta (Parquet/JSON/CSV) sıfır çıkış (egress) ücretiyle teslimini şart koşun.',
  },
  {
    id: 'T04-BURST',
    title: 'Aşım / Burst Cezai Çarpanı (Overage Multiplier)',
    weight: 14,
    re: /(aşım|overage|burst|2\.?5x|2x\s+birim|cezai\s+tarife|kapasite\s+aşım)/i,
    redline: 'Anlık trafik/kapasite aşımlarında %15 tolerans bandı tanımlayın ve aşım birim fiyatını baz tarife ile sınırlayın.',
  },
  {
    id: 'T05-SLA',
    title: 'Zayıf SLA / Sorumluluk Sınırı (Liability & Uptime Gap)',
    weight: 12,
    re: /(SLA|uptime|kesinti|cezai\s+şart|sorumluluk\s+sınır|limitation\s+of\s+liability)/i,
    redline: 'Kesinti kredilerini "gelecek fatura indirimi" yerine nakit iade ve ardışık 2 ay SLA ihlalinde tazminatsız fesih hakkına bağlayın.',
  },
  {
    id: 'T06-SHELFWARE',
    title: 'Atıl Lisans / Minimum Taahhüt (Shelfware & True-Up)',
    weight: 12,
    re: /(minimum\s+taahhüt|minimum\s+commit|true[\s-]?up|kullanılmayan\s+lisans|atıl\s+kapasite|koltuk\s+sayısı)/i,
    redline: 'Yıllık lisans azaltma (true-down %20) esnekliği ekleyin; kullanılmayan lisansları aktif modüllere kaydırma hakkı alın.',
  },
  {
    id: 'T07-FX',
    title: 'Döviz / Peşin Ödeme Nakit Akışı Riski',
    weight: 10,
    re: /(peşin\s+ödeme|upfront|kur\s+farkı|USD|EUR|\$\s*\d)/i,
    redline: 'Ödemeleri teslimat ve kabul tutanağına (milestone) bölün; yıllık peşin yerine çeyreklik ödeme planı talep edin.',
  },
  {
    id: 'T08-KVKK',
    title: 'KVKK / GDPR & Yurt Dışı Veri Aktarımı Riski',
    weight: 14,
    re: /(KVKK|GDPR|yurt\s*dışı|alt\s+işleyici|subprocessor|bulut\s+aktarım|telemetri)/i,
    redline: 'Veri işleme yerini açıkça sınırlandırın; alt işleyici değişikliğini ön onaya ve 72 saat ihlal bildirimine bağlayın.',
  },
];

export function analyzeContractDeterministic(text) {
  const findings = [];
  let riskScore = 15;

  for (const rule of TRAP_RULES) {
    const match = text.match(rule.re);
    if (match) {
      findings.push({
        id: rule.id,
        title: rule.title,
        weight: rule.weight,
        evidence: match[0],
        redline: rule.redline,
      });
      riskScore += rule.weight;
    }
  }

  riskScore = Math.min(100, riskScore);
  const severity = riskScore >= 70 ? 'KRİTİK' : riskScore >= 45 ? 'YÜKSEK' : 'ORTA';

  const amounts = Array.from(new Set(
    (text.match(/(?:\$|€|₺|USD|EUR|TRY)\s*[\d.,]+(?:\s*[KMB])?|[\d.,]+\s*(?:USD|EUR|TL|TRY|\$|€)/gi) || []).slice(0, 8)
  ));
  const percents = Array.from(new Set(
    (text.match(/%\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*%/g) || []).slice(0, 8)
  ));

  const adrHash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);

  return {
    riskScore,
    severity,
    findings,
    amounts,
    percents,
    adrHash,
  };
}

async function queryLocalOllama(model, prompt, host = 'http://127.0.0.1:11434') {
  const res = await fetch(`${host}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: { num_predict: 600, temperature: 0.2 },
    }),
  });
  if (!res.ok) {
    throw new Error(`Ollama HTTP ${res.status}`);
  }
  const data = await res.json();
  return String(data.response || '').trim();
}

export async function shredFile(filePath, options = {}) {
  const { text, format, warning } = extractTextFromFile(filePath);
  const customTerms = options.customTerms || [];
  let workingText = text;
  let maskResult = null;

  if (options.mask) {
    maskResult = maskText(text, { customTerms });
    workingText = maskResult.maskedText;
  }

  const analysis = analyzeContractDeterministic(workingText);
  let ollamaSummary = null;
  let criticVerdict = null;

  if (options.ollama) {
    const model = options.model || 'qwen3.5:9b';
    const host = options.ollamaHost || 'http://127.0.0.1:11434';
    const excerpt = workingText.slice(0, 6000);
    try {
      ollamaSummary = await queryLocalOllama(
        model,
        `Sen ATILLAYALCIN_AI_OS dom-d-sales-rfp ajanısın. Aşağıdaki maskelenmiş kurumsal teklif/sözleşme metnindeki en kritik 3 TCO/kilitlenme riskini ve karşı-teklif aksiyonunu kısa maddelerle yaz (kanıtsız sayı uydurma):\n\n${excerpt}`,
        host
      );
      if (options.critic) {
        criticVerdict = await queryLocalOllama(
          options.critic,
          `Sen ATILLAYALCIN_AI_OS bağımsız Cross-Model Critic ajanısın. Aşağıdaki taslak analizi denetle; kanıtsız iddia varsa [UNVERIFIED] ile işaretle ve PASS veya PASS_WITH_CONDITIONS kararı ver:\n\n${ollamaSummary}`,
          host
        );
      }
    } catch (err) {
      ollamaSummary = `[OLLAMA_UNAVAILABLE] Yerel Ollama (${host}) erişilemedi: ${err.message}. Deterministik yerel tarama tamamlandı.`;
    }
  }

  const lines = [
    `# ATILLAYALCIN_AI_OS v325.0.0 — Yerel İhale & TCO Redline Raporu`,
    ``,
    `- **Kaynak Dosya:** \`${path.basename(filePath)}\` (\`${format.toUpperCase()}\`)`,
    `- **Veri Egemenliği:** %100 Yerel Çalıştırma (0 Bayt Bulut Çıkışı)${maskResult ? ` • **KVKK Maskeleme:** ${maskResult.stats.totalMasked} hassas alan maskelendi` : ''}`,
    `- **Adversarial Risk Skoru:** **${analysis.riskScore}/100 (${analysis.severity})**`,
    `- **ADR Karar Mührü (SHA-256):** \`adr-${analysis.adrHash}\``,
    ``,
  ];

  if (warning) {
    lines.push(`> **Uyarı:** ${warning}`, ``);
  }

  if (analysis.amounts.length || analysis.percents.length) {
    lines.push(`## 1. Tespit Edilen Finansal & Oransal Parametreler`, ``);
    if (analysis.amounts.length) lines.push(`- **Tutarlar:** ${analysis.amounts.join(', ')}`);
    if (analysis.percents.length) lines.push(`- **Oranlar:** ${analysis.percents.join(', ')}`);
    lines.push(``);
  }

  lines.push(`## 2. Tespit Edilen Sözleşme Tuzakları & Kırmızı Çizgiler (Redlines)`, ``);
  if (analysis.findings.length === 0) {
    lines.push(`- Belirgin otomatik sözleşme tuzağı anahtar kelimesi tespit edilmedi. Manuel uzman incelemesi önerilir.`);
  } else {
    for (const f of analysis.findings) {
      lines.push(`### ${f.id} — ${f.title} (+${f.weight} Risk)`);
      lines.push(`- **Kanıt Eşleşmesi:** \`${f.evidence}\``);
      lines.push(`- **Karşı-Müzakere Redline:** ${f.redline}`);
      lines.push(``);
    }
  }

  if (ollamaSummary) {
    lines.push(`## 3. Yerel Ollama (${options.model || 'qwen3.5:9b'}) Derin Analizi`, ``, ollamaSummary, ``);
  }
  if (criticVerdict) {
    lines.push(`## 4. Bağımsız Çapraz Model Denetçi (${options.critic}) Kararı`, ``, criticVerdict, ``);
  }

  return {
    reportMd: lines.join('\n'),
    analysis,
    maskResult,
    workingText,
  };
}
