// Écrit la liste des logiciels livrés dans l'app (src/donnees/licences.json), CREDITS.md et PRIVACY.md. L'app est en français,
// ces deux fichiers sont en anglais : chaque texte de credits.ts a sa traduction dans credits-en.json, sinon le script s'arrête.
// Usage : node scripts/credits.mjs [bundle.js.map]   la carte (npx expo export:embed --sourcemap-output) dit quels paquets
// npm sont vraiment dans l'app ; sans elle, la liste déjà écrite est gardée et seul CREDITS.md est refait.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AVIS, AVIS_AR, CREDITS, DONNEES, GRATUIT } from '../src/donnees/credits.ts';

const APP = new URL('..', import.meta.url).pathname, SORTIE = join(APP, 'src/donnees/licences.json');
const lireSi = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');

// ---- bibliothèques natives qui n'arrivent pas par un paquet npm (Pods, Gradle)
const NATIFS = [
  ['ONNX Runtime 1.24.3', 'MIT', 'Copyright (c) Microsoft Corporation'],
  ['Hermes', 'MIT', 'Copyright (c) Meta Platforms, Inc. and affiliates'],
  ['Folly', 'Apache-2.0', 'Copyright (c) Meta Platforms, Inc. and affiliates'],
  ['fmt', 'MIT', 'Copyright (c) 2012 - present, Victor Zverovich and {fmt} contributors'],
  ['glog', 'BSD-3-Clause', 'Copyright (c) 2008, Google Inc.'],
  ['double-conversion', 'BSD-3-Clause', 'Copyright 2006-2011, the V8 project authors'],
  ['Boost', 'BSL-1.0', 'Copyright the Boost authors'],
  ['SocketRocket', 'BSD-3-Clause', 'Copyright (c) 2012-present, Meta Platforms, Inc.'],
  ['Yoga', 'MIT', 'Copyright (c) Facebook, Inc. and its affiliates'],
  ['AndroidX, Material, Media3', 'Apache-2.0', 'Copyright The Android Open Source Project'],
  ['Kotlin et kotlinx.coroutines', 'Apache-2.0', 'Copyright JetBrains s.r.o.'],
  ['OkHttp et Okio', 'Apache-2.0', 'Copyright Square, Inc.'],
  ['Fresco', 'MIT', 'Copyright (c) Facebook, Inc. and its affiliates'],
  ['fbjni', 'Apache-2.0', 'Copyright (c) Facebook, Inc. and its affiliates'],
  ['Firebase Messaging', 'Apache-2.0', 'Copyright Google LLC'],
  ['ShortcutBadger', 'Apache-2.0', 'Copyright Leo Lin'],
  // textes, police et modèles : leurs licences demandent d'être livrées avec l'app
  ['Hanken Grotesk (police)', 'OFL-1.1', 'Copyright 2021 The Hanken Grotesk Project Authors (https://github.com/marcologous/hanken-grotesk)'],
  ['HisnLabs tajweed-v2 (modèle, modifié)', 'Apache-2.0', 'Copyright HisnLabs'],
  ['Modèles Salam Hafs et Salam Warsh', 'CC-BY-NC-4.0', 'Copyright 2026 safisaf5'],
  ['whisper-base-ar-quran (modèle, modifié)', 'Apache-2.0', 'Copyright Tarteel'],
  ['quran-transcript', 'MIT', 'Copyright (c) 2024 The Holy Quran Technologies team'],
  ['Quran Muaalem', 'Quran Muaalem License 1.0', 'Copyright (c) 2025 obadx'],
  ['Texte du Coran, Tanzil Project', 'Conditions de Tanzil', 'Copyright (C) 2007-2024 Tanzil Project'],
  ['Texte du Coran en Warsh, Quran.ws', 'CC-BY-4.0', 'Copyright 2026 Quran.ws'],
];
/** licences qui ne sont pas dans la liste SPDX : leur texte d'origine */
const HORS_SPDX = {
  'Quran Muaalem License 1.0': 'https://raw.githubusercontent.com/obadx/quran-muaalem/HEAD/LICENSE',
  'Conditions de Tanzil': 'https://raw.githubusercontent.com/obadx/quran-transcript/HEAD/LICENSE',
};

const carte = process.argv[2];
if (carte) {
  const vus = new Set();
  const c = JSON.parse(readFileSync(carte, 'utf8'));
  for (const s of (c.sections ?? [{ map: c }]).flatMap((x) => x.map.sources ?? [])) {
    const i = s.lastIndexOf('node_modules/');
    if (i < 0) continue;
    const p = s.slice(i + 13).split('/');
    vus.add(s.slice(s.indexOf('node_modules/'), i + 13) + (p[0].startsWith('@') ? `${p[0]}/${p[1]}` : p[0]));
  }
  // les paquets natifs sans fichier JavaScript dans la carte
  for (const n of Object.keys(JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).dependencies)) if (!/^expo-dev/.test(n)) vus.add(`node_modules/${n}`);
  const paquets = new Map(), textes = {};
  for (const d of [...vus].sort()) {
    const j = JSON.parse(lireSi(join(APP, d, 'package.json')) || '{}');
    if (!j.name) continue;
    const licence = (typeof j.license === 'string' ? j.license : j.license?.type ?? 'MIT').replace(/^\((.*)\)$/, '$1');
    const f = readdirSync(join(APP, d)).find((x) => /^licen[sc]e/i.test(x));
    const t = f ? readFileSync(join(APP, d, f), 'utf8') : '';
    const droits = [...new Set((t.match(/^.*copyright .*(\d{4}|\(c\)|©).*$/gim) ?? []).map((x) => x.replace(/^[\s*#/]+/, '').trim()))].filter((x) => x.length < 160).slice(0, 2).join(' ; ');
    if (t && (!textes[licence] || t.length < textes[licence].length) && t.length > 400) textes[licence] = t.trim();
    paquets.set(j.name, { nom: j.name, licence, droits });
  }
  const spdx = (id) => fetch(HORS_SPDX[id] ?? `https://raw.githubusercontent.com/spdx/license-list-data/main/text/${id}.txt`).then((r) => { if (!r.ok) throw new Error(`${id} : ${r.status}`); return r.text(); });
  for (const [nom, licence, droits] of NATIFS) paquets.set(nom, { nom, licence, droits });
  // texte officiel de chaque licence : celui de SPDX plutôt que la copie d'un paquet, qui porte le nom de son auteur
  for (const l of new Set([...paquets.values()].map((x) => x.licence))) {
    const ids = l.split(/ OR | AND /);
    textes[l] = (await Promise.all(ids.map(spdx))).map((x) => x.trim()).join('\n\n\n');
    if (l === 'Conditions de Tanzil') textes[l] = textes[l].slice(textes[l].indexOf('Tanzil Quran Text'), textes[l].indexOf('Please check updates')).trim() + '\n\n  Please check updates at: http://tanzil.net/updates/';
  }
  if (paquets.size < 40) throw new Error(`seulement ${paquets.size} logiciels : la carte n'a pas été lue`);
  const liste = [...paquets.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  writeFileSync(SORTIE, `${JSON.stringify({ paquets: liste, textes }, null, 1)}\n`);
  console.log(`${liste.length} logiciels, ${Object.keys(textes).length} licences`);
}

const { paquets } = JSON.parse(readFileSync(SORTIE, 'utf8'));
const lien = (c) => (c.url ? `[${c.nom}](${c.url})` : c.nom);
const EN = JSON.parse(readFileSync(join(APP, 'scripts/credits-en.json'), 'utf8'));
const en = (fr) => { if (!(fr in EN)) throw new Error(`à traduire dans scripts/credits-en.json : ${fr}`); return EN[fr]; };
writeFileSync(join(APP, 'CREDITS.md'), `# Salam credits

${en(AVIS)}

<p dir="rtl">${AVIS_AR}</p>

${en(GRATUIT)}

${CREDITS.map((p) => `## ${en(p.titre)}\n\n${p.intro ? `${en(p.intro)}\n\n` : ''}| Source | What the app uses | Licence |\n|---|---|---|\n${p.liste.map((c) => `| ${lien({ ...c, nom: EN[c.nom] ?? c.nom })} | ${en(c.texte)} | ${en(c.licence)} |`).join('\n')}`).join('\n\n')}

## Open source software

The full text of each licence can be read in the app: Réglages, À propos, Crédits et licences.

| Software | Licence | Rights |
|---|---|---|
${paquets.map((p) => `| ${p.nom} | ${p.licence} | ${p.droits.replace(/\|/g, '/')} |`).join('\n')}
`);
writeFileSync(join(APP, 'PRIVACY.md'), `# Salam privacy

Last updated: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.

Salam listens to a recitation of the Quran and shows the words to fix. All the work is done on the phone.

${DONNEES.map((d) => `## ${en(d.titre)}\n\n${en(d.texte)}`).join('\n\n')}

## Contact

A question or a request about your data: [open an issue on GitHub](https://github.com/safisaf5/salam-app/issues).
`);
