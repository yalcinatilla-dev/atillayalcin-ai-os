/**
 * ATILLAYALCIN_AI_OS v325.0.0 — Google Antigravity Native Bridge
 * Zero runtime dependencies. 100% local filesystem install (0 network calls).
 *
 * Installs ATILLAYALCIN_AI_OS into Google Antigravity's standard layout:
 *   - Global scope (default): ~/.gemini/config/ (rules/ + skills/)
 *   - Workspace scope (--workspace <dir>): <dir>/.agents/ (rules/ + skills/)
 *
 * All managed files are namespaced (`aios-sovereign-kernel.md` and `aios-*` skills)
 * so existing user rules, skills, and ~/.gemini/GEMINI.md are never overwritten.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const RULE_FILENAME = 'aios-sovereign-kernel.md';

export function resolveAntigravityTarget({ workspace = null, target = null } = {}) {
  if (target) {
    return { root: path.resolve(target), scope: 'custom' };
  }
  if (workspace) {
    return { root: path.join(path.resolve(workspace), '.agents'), scope: 'workspace' };
  }
  return { root: path.join(os.homedir(), '.gemini', 'config'), scope: 'global' };
}

function parseFrontmatter(raw) {
  const text = String(raw || '').replace(/^\uFEFF/, '');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: text.trim() };
  }
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx > 0 && !line.startsWith(' ') && !line.startsWith('#')) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      meta[k] = v;
    }
  }
  return { meta, body: match[2].trim() };
}

function yamlQuote(str) {
  return JSON.stringify(String(str || '').replace(/\s+/g, ' ').trim());
}

function copyRecursive(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

export function buildSovereignRuleContent(pkgRoot, version = '500.0.0') {
  return `---
name: aios-sovereign-kernel
description: "ATILLAYALCIN_AI_OS v${version} Autonomous & Verifiable Runtime: Zero-Trust S04, Trust & Decay Engine, Tier-0/1/2 TCO Router, Context Graph, and Drive Knowledge Pool."
alwaysApply: true
---

# ATILLAYALCIN_AI_OS v${version} — Antigravity Sovereign Kernel

Bu kural dosyası, \`ATILLAYALCIN_AI_OS v${version}\` sisteminin çekirdek disiplinlerini Google Antigravity çalışma alanlarında otomatik olarak uygular.

## 1. Çekirdek Kilitler (Zorunlu)
- **Zero-Trust S04 (Halüsinasyon Kilidi):** Doğrulanmamış fiyat, benchmark, SLA maddesi, dosya yolu veya metrik asla uydurulmaz; eksik/doğrulanmamış her değer \`[UNVERIFIED]\` ile işaretlenir.
- **Anti-Simulation Kilidi:** Gerçekte çalıştırılmamış test, denetim veya Critic skoru asla simüle edilmez; çalıştırılamayan adım açıkça bildirilir.
- **Kesin Konu İzolasyonu (\`STRICT TOPIC ISOLATION\`):** Farklı projelerin veya geçmiş sohbetlerin verileri (ör. HCI/SAN metrikleri ile video/RFP bağlamı) birbirine karıştırılmaz.
- **Dil Kilidi (\`LANGUAGE_LOCK\`):** Kullanıcı Türkçe yazıyorsa analiz, tablo, başlık ve özet %100 temiz Türkçe üretilir; kod ve teknik tanımlayıcılar İngilizce korunur.
- **Çift Eksenli Değerlendirme:** Kritik teknik kararlarda hem **Teknik Değer** (mimari, güvenlik, performans, sürdürülebilirlik) hem **İş Değeri** (TCO/ROI, risk, hız) birlikte değerlendirilir.

## 2. Domain Becerileri (\`aios-*\`)
Antigravity \`skills/\` altında kurulu uzman becerileri göreve göre devreye al:
- \`aios-discipline\` — Temel yürütme disiplini, S04 ve doğrulama kuralları
- \`aios-dom-a\` — Analiz & Adli İnceleme
- \`aios-dom-b\` — Strateji & Nicel Değerlendirme (TCO, Trade-off)
- \`aios-dom-c\` — İcra & Operasyon
- \`aios-dom-d\` — Satış, RFP & Müzakere (Deal-Desk, BATNA)
- \`aios-dom-e\` — Altyapı, Cloud & Red-Team Güvenlik
- \`aios-dom-f\` — Ürün, Yazılım & AI Mühendisliği
- \`aios-dom-g\` — Yönetim, Finans & Büyüme
- \`aios-dom-h\` — Kişisel Verimlilik & Zihinsel Modeller
- \`aios-memory-adr\` — \`.team/\` kalıcı bellek, checkpoint ve \`/adr-log\` protokolü

## 3. v400.0.0 Deterministik Çalışma Zamanı & Bilgi Havuzu Köprüsü
Yönetişim kurallarını prompt tahminine bırakma; yerel çalışma zamanını doğrudan çağır:
- **Tier-0/1/2 Model & TCO Yönlendirme:** \`node "${path.join(pkgRoot, 'bin', 'cli.mjs')}" route "<görev>" [--domain DOM-D]\`
- **Trust & Decay Denetimi:** \`node "${path.join(pkgRoot, 'bin', 'cli.mjs')}" trust check --domain DOM-D --command /rfp-shred\`
- **Canlı Bilgi Grafiği (ADR → Komut → Sonuç):** \`node "${path.join(pkgRoot, 'bin', 'cli.mjs')}" graph query "<sorgu>" [--ollama]\`
- **Drive Bilgi Havuzu (Bulut modellerde \`--mask\` zorunlu):** \`node "${path.join(pkgRoot, 'bin', 'cli.mjs')}" kb search "<sorgu>" --limit 8 --mask\`
- **Hedefli Sohbet Okuma:** \`node "${path.join(pkgRoot, 'bin', 'cli.mjs')}" kb read <8-karakter-ID> --tail 10 --mask\`
`;
}

export function buildCommandSkillContent(cmdName, rawCmdMd, pkgRoot) {
  const { meta, body } = parseFrontmatter(rawCmdMd);
  const skillName = `aios-${cmdName}`;
  const desc = meta.description || `ATILLAYALCIN_AI_OS /${cmdName} workflow skill.`;
  const routedAgent = meta.agent || 'orchestrator';
  const cleanedBody = body.replace(/\$ARGUMENTS\s*$/g, '').trim();

  return `---
name: ${skillName}
description: ${yamlQuote(desc)}
---

# ATILLAYALCIN_AI_OS Workflow: \`/${cmdName}\`

- **Kaynak Komut:** \`commands/${cmdName}.md\` (Varsayılan Rol: \`@${routedAgent}\`)
- **Yerel CLI Kökü:** \`${pkgRoot}\`

## Yürütme Talimatları
${cleanedBody}

## Antigravity Uyum Notu
- Bu beceri \`ATILLAYALCIN_AI_OS\` kurulumundan otomatik dönüştürülmüştür.
- Bulut LLM oturumlarında kişisel veya gizli yerel verileri paylaşmadan önce \`--mask\` (KVKK maskeleme) bayrağını kullanın.
`;
}

export function listAntigravityManagedNames(pkgRoot) {
  const coreSkills = fs
    .readdirSync(path.join(pkgRoot, 'skills'))
    .filter((d) => fs.statSync(path.join(pkgRoot, 'skills', d)).isDirectory())
    .sort();

  const commandNames = fs
    .readdirSync(path.join(pkgRoot, 'commands'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.slice(0, -3))
    .sort();

  const commandSkills = commandNames.map((c) => `aios-${c}`);
  return {
    rule: RULE_FILENAME,
    coreSkills,
    commandNames,
    commandSkills,
    allSkills: [...coreSkills, ...commandSkills],
  };
}

export function installAntigravity(pkgRoot, options = {}) {
  let pkgVersion = '500.0.0';
  try {
    pkgVersion = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8')).version || pkgVersion;
  } catch {
    // Fallback to default constant if package.json cannot be read
  }
  const version = options.version || pkgVersion;
  const { root, scope } = resolveAntigravityTarget(options);
  const rulesDir = path.join(root, 'rules');
  const skillsDir = path.join(root, 'skills');

  fs.mkdirSync(rulesDir, { recursive: true });
  fs.mkdirSync(skillsDir, { recursive: true });

  const managed = listAntigravityManagedNames(pkgRoot);

  // 1. Write modular sovereign rule (never touches ~/.gemini/GEMINI.md)
  const rulePath = path.join(rulesDir, managed.rule);
  fs.writeFileSync(rulePath, buildSovereignRuleContent(pkgRoot, version), 'utf8');

  // 2. Copy all 10 core skills (with scripts like run_state.py)
  for (const s of managed.coreSkills) {
    const src = path.join(pkgRoot, 'skills', s);
    const dst = path.join(skillsDir, s);
    if (fs.existsSync(dst)) {
      fs.rmSync(dst, { recursive: true, force: true });
    }
    copyRecursive(src, dst);
  }

  // 3. Convert all 28 slash commands into Open Agent Skills (skills/aios-<cmd>/SKILL.md)
  for (const cmdName of managed.commandNames) {
    const rawCmd = fs.readFileSync(path.join(pkgRoot, 'commands', `${cmdName}.md`), 'utf8');
    const skillDir = path.join(skillsDir, `aios-${cmdName}`);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      buildCommandSkillContent(cmdName, rawCmd, pkgRoot),
      'utf8'
    );
  }

  return {
    root,
    scope,
    rulePath,
    coreSkillCount: managed.coreSkills.length,
    commandSkillCount: managed.commandSkills.length,
    totalItems: 1 + managed.allSkills.length,
  };
}

export function checkAntigravity(pkgRoot, options = {}) {
  const { root, scope } = resolveAntigravityTarget(options);
  const managed = listAntigravityManagedNames(pkgRoot);
  const missing = [];

  const rulePath = path.join(root, 'rules', managed.rule);
  if (!fs.existsSync(rulePath)) {
    missing.push(rulePath);
  }

  for (const s of managed.allSkills) {
    const skillMd = path.join(root, 'skills', s, 'SKILL.md');
    if (!fs.existsSync(skillMd)) {
      missing.push(skillMd);
    }
  }

  return {
    root,
    scope,
    expected: 1 + managed.allSkills.length,
    missing,
    ok: missing.length === 0,
  };
}

export function uninstallAntigravity(pkgRoot, options = {}) {
  const { root, scope } = resolveAntigravityTarget(options);
  const managed = listAntigravityManagedNames(pkgRoot);
  let removed = 0;

  const rulePath = path.join(root, 'rules', managed.rule);
  if (fs.existsSync(rulePath)) {
    fs.rmSync(rulePath, { force: true });
    removed += 1;
  }

  for (const s of managed.allSkills) {
    const skillDir = path.join(root, 'skills', s);
    if (fs.existsSync(skillDir)) {
      fs.rmSync(skillDir, { recursive: true, force: true });
      removed += 1;
    }
  }

  return { root, scope, removed };
}
