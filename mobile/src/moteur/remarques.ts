// Port de service/salam_service/remarques.py : les notes en écriture phonétique réécrites en phrases.
const VOYELLE: Record<string, [string, string]> = { 'َ': ['a (fatha)', 'a (fatha)'], 'ُ': ['ou (damma)', 'u (damma)'], 'ِ': ['i (kasra)', 'i (kasra)'],
  '۪': ['é penché (imala)', 'leaning e (imala)'], 'ؙ': ['ou furtif (ikhtilas)', 'brief u (ikhtilas)'] };
const MADD: Record<string, [string, string]> = { 'ا': ['a', 'a'], 'ۦ': ['i', 'i'], 'ۥ': ['ou', 'u'], 'ـ': ['é (imala)', 'e (imala)'] };
const SPECIAL: Record<string, [string, string]> = {
  'ڇ': ['le rebond de la qalqala', 'the qalqalah bounce'], 'ں': ['le noun caché (ikhfaʾ)', 'the hidden nun (ikhfaʾ)'],
  '۾': ['le mim caché (ikhfaʾ)', 'the hidden mim (ikhfaʾ)'], 'ۜ': ['la petite pause sans souffle (sakt)', 'the short breathless pause (sakt)'],
  'ٲ': ['la hamza adoucie (tas-hil)', 'the softened hamza (tas-hil)'], 'ء': ['la hamza (coup de glotte)', 'the hamza (glottal stop)'] };
const L = { fr: 0, en: 1 } as const;
type Lg = keyof typeof L;

function morceaux(s: string, langue: Lg): string[] {
  const k = L[langue], out: string[] = [];
  const cs = [...s];
  for (let i = 0; i < cs.length;) {
    const c = cs[i];
    let n = 0;
    while (i < cs.length && cs[i] === c) { i++; n++; }
    if (c in VOYELLE) out.push((k === 0 ? 'la voyelle ' : 'the vowel ') + VOYELLE[c][k]);
    else if (c in MADD) out.push(k === 0 ? `un allongement en ${MADD[c][0]}` : `a lengthened ${MADD[c][1]}`);
    else if (c in SPECIAL) out.push(SPECIAL[c][k]);
    else if (n >= 2) out.push(k === 0 ? `« ${c} » doublé (chadda)` : `“${c}” doubled (shadda)`);
    else out.push(k === 0 ? `la lettre « ${c} »` : `the letter “${c}”`);
  }
  return out;
}

const liste = (m: string[], langue: Lg) => m.length <= 1 ? m.join('') : m.slice(0, -1).join(', ') + (langue === 'fr' ? ' et ' : ' and ') + m[m.length - 1];

export function phrase(regle: string, attendu: unknown, entendu: unknown, langue: string): string | null {
  if (!(langue in L) || !['letter', 'dropped', 'added'].includes(regle) || typeof attendu !== 'string' || typeof entendu !== 'string') return null;
  const lg = langue as Lg;
  let at = attendu, en = entendu;
  if (regle === 'letter') {
    while (at.length > 1 && en.length > 1 && at[0] === en[0]) { at = at.slice(1); en = en.slice(1); }
    while (at.length > 1 && en.length > 1 && at[at.length - 1] === en[en.length - 1]) { at = at.slice(0, -1); en = en.slice(0, -1); }
  }
  const a = liste(morceaux(at, lg), lg), e = liste(morceaux(en, lg), lg);
  const fr = lg === 'fr';
  const simple = (x: string) => x.length === 1 && !(x in VOYELLE) && !(x in MADD) && !(x in SPECIAL);
  if (regle === 'letter' && simple(at) && simple(en)) return fr ? `« ${en} » prononcé à la place de « ${at} »` : `“${en}” pronounced instead of “${at}”`;
  if (regle === 'letter' && a && e) {
    if (at.includes('ڇ') && !en.includes('ڇ')) return fr ? `qalqala manquée : on attendait ${a}, j'ai entendu ${e}` : `qalqalah missed: expected ${a}, heard ${e}`;
    if (en.includes('ڇ') && !at.includes('ڇ')) return fr ? `rebond (qalqala) là où il n'y en a pas : on attendait ${a}` : `a qalqalah bounce where there is none: expected ${a}`;
    return fr ? `on attendait ${a}, j'ai entendu ${e}` : `expected ${a}, heard ${e}`;
  }
  if (regle === 'dropped' && a) return fr ? `il manque ${a}` : `missing: ${a}`;
  if (regle === 'added' && e) return fr ? `en trop : ${e}` : `extra: ${e}`;
  return null;
}
