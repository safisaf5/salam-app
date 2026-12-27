// Écriture phonétique d'un verset, tirée de la prononciation attendue par le moteur (coran.ts : attendu), donc propre
// à chaque lecture : Warsh a ses imala (ē), sa hamza adoucie, ses madd badal de 6 temps, sa sila du mim, etc.
// Chaque son est un segment qu'on peut toucher pour savoir comment le prononcer.
import { attendu, type Mot } from './coran.ts';

export interface Son { t: string; cle: string; regle?: string }      // t : écriture latine ; cle : son (voir SONS)
export interface MotPhonetique { sons: Son[] }

const CONSONNES: Record<string, string> = {
  'ء': 'ʾ', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'ḥ', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z',
  'س': 's', 'ش': 'sh', 'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ع': 'ʿ', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k',
  'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ٲ': 'ʾ̆',
};
const COURTES: Record<string, string> = { 'َ': 'a', 'ُ': 'u', 'ِ': 'i', '۪': 'é', 'ؙ': 'ŭ' };
const LONGUES: Record<string, string> = { 'ا': 'ā', 'ۥ': 'ū', 'ۦ': 'ī', 'ـ': 'ē' };
const EXPOSANT: Record<number, string> = { 1: '', 2: '', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶' };

/** les sons de chaque mot du passage (mots d'un ou plusieurs versets, dans l'ordre) */
export function transcrire(mots: Mot[]): MotPhonetique[] {
  if (!mots.length) return [];
  const ref = attendu(mots);
  const ph = [...ref.phonemes];
  const VOY = new Set([...'َُؙِ۪']);
  const dernier = ref.spans.length - 1;
  // règle du madd qui commence en j (m lettres), d'après ce qui l'entoure : les données ne portent que la longueur
  const regleDe = (j: number, m: number, a: number, e: number, w: number): string | undefined => {
    if (m <= 2) return ph[j - 2] === 'ء' || ph[j - 2] === 'ٲ' ? 'BadalMadd' : 'NormalMaddRule';
    const apres = ph[j + m];
    if (w === dernier && j + m >= e - 1) return 'AaredMaddRule';   // dernière lettre avant l'arrêt
    if (j + m < e) {
      if (apres === 'ء') return 'MottaselMaddRule';
      if (!VOY.has(ph[j + m + 1] ?? '')) return 'LazemMaddRule';     // soukoun ou chadda après le madd
    } else {
      if (w === dernier) return 'AaredMaddRule';
      const [a2] = ref.spans[w + 1];
      if (ph[a2] === 'ء' || ph[a2] === 'ٲ') return 'MonfaselMaddRule';
    }
    if (j + m >= e - 1 && w === dernier) return 'AaredMaddRule';
    if (ph[j - 2] === 'ء' || ph[j - 2] === 'ٲ') return 'BadalMadd';
    return 'LazemMaddRule';
  };
  return ref.spans.map(([a, e], w) => {
    const sons: Son[] = [];
    for (let i = a; i < e;) {
      const c = ph[i];
      let n = 1;
      while (i + n < e && ph[i + n] === c) n++;
      if (c in CONSONNES) {
        // chadda : la lettre doublée ; ن et م doublés portent aussi la ghunna
        sons.push({ t: CONSONNES[c].repeat(Math.min(n, 2)), cle: n >= 2 ? (c === 'ن' || c === 'م' ? `${c}:ghunna` : `${c}:chadda`) : c });
      } else if (c in COURTES) {
        const l = ph[i + 1];
        if (l && l in LONGUES) {     // voyelle suivie de son allongement : une seule voyelle longue
          let m = 0;
          while (i + 1 + m < e && ph[i + 1 + m] === l) m++;
          sons.push({ t: LONGUES[l] + (EXPOSANT[m] ?? `${m}`), cle: l, regle: regleDe(i + 1, m, a, e, w) });
          i += 1 + m;
          continue;
        }
        sons.push({ t: COURTES[c], cle: c });
      } else if (c in LONGUES) {
        sons.push({ t: LONGUES[c] + (EXPOSANT[n] ?? `${n}`), cle: c, regle: regleDe(i, n, a, e, w) });
      } else if (c === 'ں') sons.push({ t: 'ñ', cle: c });
      else if (c === '۾') sons.push({ t: 'm̃', cle: c });
      else if (c === 'ڇ') sons.push({ t: 'ᵊ', cle: c });
      else if (c === 'ۜ') sons.push({ t: '·', cle: c });
      else sons.push({ t: c, cle: c });
      i += n;
    }
    return { sons };
  });
}

// ---------- comment prononcer chaque son ----------
const LETTRE: Record<string, string> = {
  'ء': 'Hamza : coup de glotte net, comme la coupure entre les deux « a » de « na-ïf » prononcé lentement.',
  'ب': 'Bâ : comme le b français, lèvres bien fermées.', 'ت': 'Tâ : t léger, bout de la langue contre la base des incisives du haut.',
  'ث': 'Thâ : comme « th » de l’anglais « think », bout de la langue entre les dents, sans voix.',
  'ج': 'Jîm : « dj », milieu de la langue contre le palais.', 'ح': 'Ḥâ : souffle serré au milieu de la gorge, sans raclement (comme pour embuer une vitre, en plus serré).',
  'خ': 'Khâ : raclement du haut de la gorge, comme la jota espagnole.', 'د': 'Dâl : comme le d français.',
  'ذ': 'Dhâl : comme « th » de l’anglais « this », langue entre les dents, avec la voix.', 'ر': 'Râ : r roulé d’un seul battement, du bout de la langue.',
  'ز': 'Zây : comme le z français.', 'س': 'Sîn : s sifflant et léger.', 'ش': 'Shîn : comme « ch » de « chat ».',
  'ص': 'Ṣâd : s emphatique, langue plaquée en arrière, son grave et plein.', 'ض': 'Ḍâd : d emphatique, bord de la langue contre les molaires.',
  'ط': 'Ṭâ : t emphatique, son grave, langue relevée.', 'ظ': 'Ẓâ : « th » de « this » emphatique, langue entre les dents, son grave.',
  'ع': 'ʿAyn : la voix passe en serrant le milieu de la gorge, comme un « a » étranglé.', 'غ': 'Ghayn : r grasseyé du fond de la gorge, comme le r parisien.',
  'ف': 'Fâ : comme le f français.', 'ق': 'Qâf : k très profond, au fond de la gorge, contre la luette.',
  'ك': 'Kâf : comme le k français, avec un léger souffle.', 'ل': 'Lâm : comme le l français ; grave et plein dans le nom « Allah » après a ou u.',
  'م': 'Mîm : comme le m français.', 'ن': 'Noun : comme le n français.', 'ه': 'Hâ : h expiré, comme un soupir léger.',
  'و': 'Wâw : comme « ou » de « oui ».', 'ي': 'Yâ : comme « y » de « yeux ».',
  'ٲ': 'Hamza adoucie (tas-hil) : entre la hamza et le a, sans coup de glotte franc.',
};
const AUTRES: Record<string, string> = {
  'َ': 'Fatha : a bref.', 'ُ': 'Damma : ou bref, lèvres arrondies.', 'ِ': 'Kasra : i bref.',
  '۪': 'Imala : a penché vers é.', 'ؙ': 'Ikhtilas : ou à peine prononcé, très bref.',
  'ں': 'Ikhfaʾ : n caché, le son passe par le nez sans que la langue touche le palais, pendant deux temps.',
  '۾': 'Iqlab ou ikhfaʾ du mim : m caché, lèvres à peine fermées, son nasal de deux temps.',
  'ڇ': 'Qalqala : petit rebond après la lettre (ق ط ب ج د) quand elle porte un soukoun.',
  'ۜ': 'Sakt : petite pause sans reprendre son souffle.',
};
const POURQUOI: Record<string, { hafs: string; warsh: string }> = {
  NormalMaddRule: { hafs: 'Madd naturel : 2 temps, ni plus ni moins.', warsh: 'Madd naturel : 2 temps, ni plus ni moins.' },
  BadalMadd: { hafs: 'Madd badal (hamza avant la voyelle longue) : 2 temps en Hafs.',
    warsh: 'Madd badal (hamza avant la voyelle longue) : Warsh par al-Azraq l’allonge, 2, 4 ou 6 temps ; on garde la même longueur partout.' },
  MottaselMaddRule: { hafs: 'Madd muttasil (hamza dans le même mot) : 4 ou 5 temps en Hafs, obligatoire.',
    warsh: 'Madd muttasil (hamza dans le même mot) : 6 temps en Warsh.' },
  MonfaselMaddRule: { hafs: 'Madd munfasil (le mot suivant commence par une hamza) : 4 ou 5 temps en Hafs.',
    warsh: 'Madd munfasil (le mot suivant commence par une hamza) : 6 temps en Warsh.' },
  LazemMaddRule: { hafs: 'Madd lazim (soukoun ou chadda juste après) : 6 temps.', warsh: 'Madd lazim (soukoun ou chadda juste après) : 6 temps.' },
  AaredMaddRule: { hafs: 'Madd ʿarid (arrêt sur ce mot) : 2, 4 ou 6 temps, au choix, mais le même partout.',
    warsh: 'Madd ʿarid (arrêt sur ce mot) : 2, 4 ou 6 temps, au choix, mais le même partout.' },
};
const LONGUE: Record<string, string> = { 'ا': 'a long', 'ۥ': 'ou long', 'ۦ': 'i long', 'ـ': 'é long (imala)' };

/** explication d'un son, avec la longueur propre à la lecture pour les madd */
export function expliquer(s: Son, riwaya: string): string {
  const [c, k] = s.cle.split(':');
  if (k === 'chadda') return `${LETTRE[c] ?? c} Doublée (chadda) : on appuie dessus, comme deux lettres.`;
  if (k === 'ghunna') return `${LETTRE[c] ?? c} Doublée avec ghunna : on la tient deux temps en faisant passer le son par le nez.`;
  if (c in LONGUE) {
    const n = [...s.t].length > 1 ? (({ '³': 3, '⁴': 4, '⁵': 5, '⁶': 6 } as Record<string, number>)[[...s.t].pop()!] ?? 2) : 2;
    const lecture = riwaya === 'warsh' ? 'Warsh' : 'Hafs';
    const base = `${LONGUE[c][0].toUpperCase()}${LONGUE[c].slice(1)}, tenu ${n} temps`;
    if (c === 'ـ') return `${base}. Imala de Warsh : le a penche vers é.`;
    const pourquoi = (POURQUOI[s.regle ?? ''] ?? {})[riwaya === 'warsh' ? 'warsh' : 'hafs'];
    return pourquoi ? `${base}. ${pourquoi}` : `${base}. Madd naturel (${lecture}).`;
  }
  return LETTRE[c] ?? AUTRES[c] ?? c;
}
