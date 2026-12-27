// Niveaux de correction, du débutant au professeur. Chaque niveau ajoute une famille de fautes ; ce qui n'est pas
// encore une faute à ce niveau devient un conseil (affiché sans bloquer), ou disparaît au premier niveau.
//   1 Mots       : le bon mot, au bon endroit (prononciation libre : ح/ه, ق/ك, ع/ء… ne comptent pas)
//   2 Lettres    : chaque lettre (sautée, ajoutée, changée)
//   3 Voyelles   : fatha, damma, kasra, soukoun, chadda (ancien niveau « apprenant »)
//   4 Tajwid     : madd long oublié, ghunna, idgham, ikhfa, iqlab, qalqala
//   5 Professeur : tout, y compris le madd naturel oublié, les longueurs de madd et leur régularité (ancien niveau « strict »)
// Le madd naturel oublié n'est qu'un conseil au niveau 4 : chez des élèves notés par des humains, la remarque tombait à tort
// 10 fois sur 15 (eval/resultats/madd-app.md).
// Les madd sont jugés grâce aux unités « madd » du Coran phonétique (assets/coran), calculé avec quran-transcript < 0.7 :
// dès la 0.7 elles disparaissent et plus rien n'est dit des madd. tests/madd.test.ts le vérifie.
import type { Note } from './imam.ts';

export type Niveau = 1 | 2 | 3 | 4 | 5;
export const NIVEAUX: { n: Niveau; titre: string; texte: string }[] = [
  { n: 1, titre: 'Mots', texte: 'Le bon mot au bon endroit. La prononciation n’est pas jugée : un mot reconnaissable est juste.' },
  { n: 2, titre: 'Lettres', texte: 'Chaque lettre doit y être : lettre sautée, ajoutée ou changée. Les voyelles restent en conseil.' },
  { n: 3, titre: 'Voyelles', texte: 'Fatha, damma, kasra, soukoun et chadda. Le tajwid reste en conseil.' },
  { n: 4, titre: 'Tajwid', texte: 'Madd long oublié, ghunna, idgham, ikhfa, iqlab, qalqala. Le madd naturel et la longueur des madd (allongements) restent en conseil.' },
  { n: 5, titre: 'Professeur', texte: 'Tout ce que l’app sait relever, sans rien laisser en conseil : aussi la longueur des madd (allongements).' },
];
export const titreNiveau = (n: Niveau) => NIVEAUX[n - 1].titre;

const LETTRES = new Set(['word', 'letter', 'dropped', 'added', 'chadda_ajoutee']);
const VOYELLES = new Set(['vowel', 'voyelle_ajoutee', 'shadda']);
const TAJWID = new Set(['qalqalah', 'ikhfa', 'iqlab', 'ghunnah', 'idgham_ghunnah', 'idgham']);
export const estMadd = (r: string) => /Madd/.test(r);

/** niveau (1-5) à partir duquel cette note devient une faute */
export function niveauDeLaNote(n: Note): Niveau {
  if (LETTRES.has(n.rule)) return n.rule === 'word' ? 1 : 2;
  if (VOYELLES.has(n.rule)) return 3;
  if (TAJWID.has(n.rule)) return 4;
  if (estMadd(n.rule) && n.rule !== 'NormalMaddRule' && !n.rule.endsWith(':uneven') && n.heard === 0) return 4;   // madd long oublié
  return 5;                                                                           // madd naturel oublié, longueurs, madd en trop, régularité
}

// ---------- niveau 1 : le mot est-il reconnaissable ? ----------
// squelette du mot : les consonnes seulement, lettres proches confondues (makhraj encore incertain chez un débutant)
const PROCHES: Record<string, string> = { 'ح': 'ه', 'خ': 'ه', 'ع': 'ء', 'ق': 'ك', 'ص': 'س', 'ث': 'س', 'ض': 'د', 'ط': 'ت',
  'ظ': 'ز', 'ذ': 'ز', 'غ': 'ر', 'ں': 'ن', '۾': 'م' };
// voyelles, madd, qalqala ; et les sons qu'un débutant avale ou ajoute souvent : hamza, ع, و et ي (semi-voyelles)
const IGNORES = new Set([...'َُِْ۪ـٲؙۜاۥۦڇ', 'ء', 'ع', 'و', 'ي']);
export function squelette(ph: string): string {
  let s = '';
  for (const c of ph) {
    if (IGNORES.has(c)) continue;
    const x = PROCHES[c] ?? c;
    if (IGNORES.has(x)) continue;
    if (s[s.length - 1] !== x) s += x;    // chadda : lettre doublée → une seule
  }
  return s;
}

function lev(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let p = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; }
  }
  return d[b.length];
}

/** au niveau 1 : le mot entendu est-il trop loin du mot attendu pour être le même mot ? */
export function motMeconnaissable(attendu: string, entendu: string): boolean {
  const a = squelette(attendu), e = squelette(entendu);
  if (a.length <= 1) return false;                          // و، ف، ب… : trop court pour juger
  return lev(a, e) > Math.max(1, Math.round(a.length * 0.34));   // une lettre d'écart au moins est pardonnée
}
