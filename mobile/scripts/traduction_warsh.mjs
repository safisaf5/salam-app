// Traduction française pour la numérotation Warsh (madani, 6214 versets) à partir de la traduction Hafs (6236).
// Les mots des deux textes sont alignés sourate par sourate (squelette des lettres, sans signes) ; chaque verset Hafs
// va au verset Warsh où se trouve son dernier mot. Un verset Warsh qui ne reçoit rien reste vide : sa traduction est
// portée par le verset suivant. Les signes de pause (waqf.json) suivent le même appariement des mots. Usage : node scripts/traduction_warsh.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const lire = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const H = lire('../assets/coran/hafs.coran'), W = lire('../assets/coran/warsh.coran');
const TRAD = lire('../src/donnees/traduction.json');
const WAQF = lire('../src/donnees/waqf.json');      // signes de pause, places Hafs « s:v » → { mot: signe }
const waqfW = {};
const versHafs = {};   // « s:v » Warsh → [[premier mot Warsh, verset Hafs], …] quand ce n'est pas le même numéro
const squelette = (t) => t.normalize('NFC').replace(/[ࡰ-ࢇٱآأإ]/g, 'ا').replace(/ى/g, 'ي')
  .replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي').replace(/[^ء-غف-ي]/g, '').replace(/[اءوي]/g, '');
const mots = (versets, s) => versets.filter((v) => v.s === s).flatMap((v) => v.t.map((t, i) => ({ v: v.v, i, k: squelette(t) })));
const fr = [];
let vides = 0;
for (let s = 1; s <= 114; s++) {
  const a = mots(H, s), b = mots(W, s), n = a.length, m = b.length;
  // plus longue sous-suite commune, puis on remonte pour apparier les mots
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i][j] = a[i].k === b[j].k ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const vers = new Array(n).fill(-1), apparie = new Array(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i].k === b[j].k) { apparie[i] = true; vers[i++] = j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  // mot Hafs sans pendant : on prend le pendant du mot d'avant (ou d'après)
  for (let i = 0; i < n; i++) if (vers[i] < 0) vers[i] = i ? vers[i - 1] : -1;
  for (let i = n - 1; i >= 0; i--) if (vers[i] < 0) vers[i] = vers[i + 1] ?? 0;
  const nbW = Math.max(...b.map((x) => x.v));
  const res = Array.from({ length: nbW }, () => []);
  const nbH = Math.max(...a.map((x) => x.v));
  for (let vh = 1; vh <= nbH; vh++) {
    let dernier = -1;
    for (let i = 0; i < n; i++) if (a[i].v === vh) dernier = i;
    const t = TRAD.fr[s - 1][vh - 1];
    if (s === 1 && vh === 1) continue;                     // la basmala n'est pas un verset de la Fatiha en Warsh
    res[b[vers[dernier]].v - 1].push(t);
  }
  fr.push(res.map((x) => x.join(' ')));
  // verset Hafs de chaque mot Warsh (pour les imams Warsh d'EveryAyah numérotés comme Hafs)
  const hafsDe = new Array(m).fill(-1);
  for (let i = 0; i < n; i++) if (apparie[i] && hafsDe[vers[i]] < 0) hafsDe[vers[i]] = a[i].v;
  // un mot sans pendant suit le mot d'avant ; le premier mot d'un verset Warsh suit celui d'après (17:44, 19:91, 26:216, 36:69, 42:3
  // et 91:15 renvoyaient sinon au verset Hafs précédent)
  for (let j = m - 2; j >= 0; j--) if (hafsDe[j] < 0 && b[j].i === 0 && b[j + 1].v === b[j].v) hafsDe[j] = hafsDe[j + 1];
  for (let j = 0; j < m; j++) if (hafsDe[j] < 0) hafsDe[j] = j ? hafsDe[j - 1] : 1;
  for (let j = 0; j < m; j++) {
    const cle = `${s}:${b[j].v}`;
    const seg = (versHafs[cle] ??= []);
    if (!seg.length || seg[seg.length - 1][1] !== hafsDe[j]) seg.push([b[j].i, hafsDe[j]]);
  }
  // signes de pause : du mot Hafs au mot Warsh apparié (pas de signe en fin de verset Warsh, l'arrêt y est déjà marqué)
  for (let i = 0; i < n; i++) {
    // la sakta (petit sîn ۜ de 18:1, 36:52, 75:27 et 83:14) est propre à Hafs
    const signe = WAQF[`${s}:${a[i].v}`]?.[a[i].i]?.replace(/\u06DC/g, '');
    const j = vers[i];
    if (!signe || j < 0 || b[j].k !== a[i].k) continue;
    if (b[j + 1]?.v !== b[j].v) continue;
    (waqfW[`${s}:${b[j].v}`] ??= {})[b[j].i] = signe;
  }
  for (const [i, x] of res.entries()) if (!x.length) { vides++; if (vides <= 40) console.log('vide', `${s}:${i + 1}`); }
}
writeFileSync(new URL('../src/donnees/traduction_warsh.json', import.meta.url), JSON.stringify({ fr }));
// signes de pause affichés en Warsh : ceux du mushaf Warsh du Complexe (scripts/waqf_warsh.py), plus ceux de Hafs reportés ici
for (const [cle, seg] of Object.entries(versHafs)) if (seg.length === 1 && String(seg[0][1]) === cle.split(':')[1]) delete versHafs[cle];
writeFileSync(new URL('../src/donnees/versets_warsh_hafs.json', import.meta.url), JSON.stringify(versHafs));
writeFileSync(new URL('../src/donnees/nb_versets_warsh.json', import.meta.url), JSON.stringify(fr.map((x) => x.length)));
console.log('versets Warsh numérotés autrement qu’en Hafs :', Object.keys(versHafs).length);
console.log('signes de pause Hafs :', Object.values(WAQF).reduce((a, x) => a + Object.keys(x).length, 0),
  'reportés en Warsh :', Object.values(waqfW).reduce((a, x) => a + Object.keys(x).length, 0));
console.log('versets Warsh sans traduction propre :', vides);
