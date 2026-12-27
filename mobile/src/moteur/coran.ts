// Le Coran phonétique précalculé (scripts/precalculer_coran.py) et la reconstruction d'un passage récité,
// comme imam.expected / imam.recited côté Python.
import { distance, opcodes } from './levenshtein.ts';

export const GENRES = ['madd', 'qalqalah', 'ikhfa', 'iqlab', 'ghunnah', 'idgham_ghunnah', 'idgham', 'shadda'] as const;
export type Genre = (typeof GENRES)[number];

// [début, fin, genre, décalage du mot, longueur attendue, règle, lettre] relatifs au début du mot
export type UniteBrute = [number, number, number, number, number, string, string];
export type Piece = [string, UniteBrute[]];
// m milieu, d début de souffle, f fin, s seul ; au bord du verset, a : lié au verset d'avant, l : lié à celui d'après, b : aux deux
export interface Verset { s: number; v: number; t: string[]; p: { m: Piece; d?: Piece; f?: Piece; s?: Piece; a?: Piece; l?: Piece; b?: Piece }[]; r?: 'warsh' }

export interface Unite { s: number; e: number; kind: Genre; word: number; golden: number; allowed: number[]; rule: string; char: string }

export interface Ref {
  words: string[];
  phonemes: string;
  spans: [number, number][];
  units: Unite[];
  index: number[];     // place de chaque mot dans le passage (un mot repris après une pause apparaît deux fois)
  stops: number[];
  restarts: number[];
  ends: number[];      // positions dans words où un souffle se termine
  riwaya: 'hafs' | 'warsh';
  coupe?: number;      // le souffle s'arrête au milieu du mot d'après : il se juge jusqu'à ce son entendu
}

/** un mot du passage : verset et rang du mot dans le verset (0…) */
export interface Mot { verset: Verset; k: number }

// Hafs : longueurs que le maître accepte (imam.MADD)
export const MADD: Record<string, [number[], string, string, string]> = {
  NormalMaddRule: [[2], 'المد الطبيعي', 'natural madd', 'madd naturel'],
  MonfaselMaddRule: [[2, 4, 5], 'المد المنفصل', 'separated madd (munfasil)', 'madd munfasil'],
  MottaselMaddRule: [[4, 5, 6], 'المد المتصل', 'joined madd (muttasil)', 'madd muttasil'],
  MottaselMaddPauseRule: [[4, 5, 6], 'المد المتصل وقفا', 'joined madd at a stop', 'madd muttasil à l’arrêt'],
  LazemMaddRule: [[6], 'المد اللازم', 'necessary madd (lazim)', 'madd lazim'],
  AaredMaddRule: [[2, 4, 6], 'المد العارض للسكون', 'madd before a stop (ʿarid)', 'madd ʿarid (à l’arrêt)'],
  LeenMaddRule: [[2, 4, 6], 'مد اللين', 'soft madd (lin)', 'madd lin'],
  BadalMadd: [[2], 'مد البدل', 'madd after a hamza (badal)', 'madd badal'],
  LeenHamzaMadd: [[4, 6], 'مد اللين المهموز', 'soft madd before a hamza (lin)', 'madd lin devant une hamza'],
};

// Warsh (al-Azraq) : longueurs acceptées (imam.WARSH_ALLOWED). Munfasil et muttasil se tiennent 6 temps, mais le modèle
// n'en écrit jamais plus de 4 : de 4 à 6 passent ; quand la durée est mesurée, listen demande bien 6.
export const WARSH_MADD: Record<string, number[]> = {
  NormalMaddRule: [2], MonfaselMaddRule: [4, 5, 6], MottaselMaddRule: [4, 5, 6], MottaselMaddPauseRule: [4, 5, 6],
  LazemMaddRule: [6], AaredMaddRule: [2, 4, 6], LeenMaddRule: [2, 4, 6], BadalMadd: [2, 4, 6],
};

export class Coran {
  private parCle = new Map<string, Verset>();
  readonly versets: Verset[];
  constructor(versets: Verset[]) {
    this.versets = versets;
    for (const x of versets) this.parCle.set(`${x.s}:${x.v}`, x);
  }
  /** nombre de versets de la sourate s dans cette lecture */
  nbVersets(s: number): number { let n = 0; while (this.parCle.has(`${s}:${n + 1}`)) n++; return n; }
  verset(s: number, v: number): Verset {
    const x = this.parCle.get(`${s}:${v}`);
    if (!x) throw new Error(`verset ${s}:${v} absent`);
    return x;
  }
  /** mots [debut, fin) du verset (0…) */
  mots(s: number, v: number, debut = 0, fin?: number): Mot[] {
    const x = this.verset(s, v);
    const out: Mot[] = [];
    for (let k = debut; k < (fin ?? x.t.length); k++) out.push({ verset: x, k });
    return out;
  }
}

export function forme(m: Mot, premier: boolean, dernier: boolean, lieAvant: boolean, lieApres: boolean): Piece {
  const p = m.verset.p[m.k];
  const n = m.verset.t.length;
  if (lieAvant && lieApres) return p.b ?? p.a ?? p.l ?? p.m;
  if (lieAvant && (!dernier || n === 1)) return p.a ?? p.m;
  if (lieApres) return p.l ?? p.m;
  // une fin de verset est une pause, un début de verset un départ, sauf si le récitant a enchaîné les deux (recite)
  const debut = premier || m.k === 0, fin = dernier || m.k === n - 1;
  if (debut && fin) return p.s ?? p.m;
  if (debut) return p.d ?? p.m;
  if (fin) return p.f ?? p.m;
  return p.m;
}

/** imam.expected sur un souffle : les mots tels qu'ils sonnent, le premier en début de souffle, le dernier en pause.
 *  lies : rangs des mots qui ouvrent un verset enchaîné sans pause avec celui d'avant ; ouvert : pas de pause après le dernier */
export function attendu(mots: Mot[], lies?: Set<number>, ouvert = false): Ref {
  let ph = '';
  const spans: [number, number][] = [], units: Unite[] = [];
  const riwaya = mots[0]?.verset.r ?? 'hafs', n = mots.length - 1;
  mots.forEach((m, i) => {
    const [sons, us] = forme(m, i === 0, i === n && !ouvert, i > 0 && !!lies?.has(i), i < n ? !!lies?.has(i + 1) : ouvert && m.k === m.verset.t.length - 1);
    const o = ph.length;
    spans.push([o, o + sons.length]);
    for (const [s, e, g, dw, golden, rule, char] of us) {
      units.push({ s: s + o, e: e + o, kind: GENRES[g], word: i + dw, golden, rule, char,
                   allowed: riwaya === 'warsh' && rule in WARSH_MADD ? WARSH_MADD[rule] : rule && MADD[rule] ? MADD[rule][0] : [] });
    }
    ph += sons;
  });
  return { words: mots.map((m) => m.verset.t[m.k]), phonemes: ph, spans, units, index: mots.map((_, i) => i),
           stops: [], restarts: [0], ends: [mots.length - 1], riwaya };
}

function joindre(parts: [Ref, number][]): Ref {
  const words: string[] = [], spans: [number, number][] = [], units: Unite[] = [], index: number[] = [];
  let ph = '';
  for (const [r, a] of parts) {
    const o = ph.length, w0 = words.length;
    words.push(...r.words);
    r.words.forEach((_, k) => index.push(a + k));
    for (const [x, y] of r.spans) spans.push([x + o, y + o]);
    for (const u of r.units) units.push({ ...u, s: u.s + o, e: u.e + o, word: u.word + w0 });
    ph += r.phonemes;
  }
  const ends: number[] = [];
  let k = 0;
  for (const [r] of parts) { k += r.words.length; ends.push(k - 1); }
  return { words, phonemes: ph, spans, units, index, stops: ends.slice(0, -1).map((e) => index[e]),
           restarts: parts.map(([, a]) => a), ends, riwaya: parts.length ? parts[0][0].riwaya : 'hafs' };
}

type Decoupe = [number, number][];
function comparer(x: Decoupe, y: Decoupe): number {  // ordre des listes de tuples Python
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i][0] !== y[i][0]) return x[i][0] - y[i][0];
    if (x[i][1] !== y[i][1]) return x[i][1] - y[i][1];
  }
  return x.length - y.length;
}

/** imam.recited : où le récitant s'est arrêté (waqf) et d'où il a repris (ibtida), chaque souffle jugé à part */
export function recite(mots: Mot[], entendu: string, back = 4, margin = 3, apres?: Mot): Ref {
  const heard = entendu.replaceAll(' ', '');
  const c = apres ? coupure(mots, heard, apres) : 0;
  return c ? { ...reciter(mots, heard.slice(0, c), back, margin, true), coupe: c } : reciter(mots, heard, back, margin, false);
}

/** Un récitant lent garde une lettre doublée (« حَتَّىٰ », « رَبِّكَ ») une demi-seconde, bouche fermée : la découpe y voit une
 *  respiration, et le souffle finit sur le début du mot d'après. Rend le nombre de sons entendus avant ce mot, ou 0 si le
 *  souffle s'arrête bien au dernier mot. */
function coupure(mots: Mot[], heard: string, apres: Mot): number {
  const lies = apres.k === 0 ? new Set([mots.length]) : undefined;
  const r = attendu([...mots, apres], lies), a = r.spans[mots.length][0], z = r.phonemes.length;
  let d = distance(attendu(mots).phonemes, heard) - 1, q = 0;      // deux sons de mieux qu'une pause, au moins
  for (let e = a + 2; e <= z; e++) { const x = distance(r.phonemes.slice(0, e), heard); if (x < d) { d = x; q = e; } }
  let c = 0;
  if (q) for (const [, i1, i2, j1, j2] of opcodes(r.phonemes.slice(0, q), heard)) if (i1 <= a && a <= i2) c = i2 > i1 ? j1 + Math.round(((a - i1) * (j2 - j1)) / (i2 - i1)) : j1;
  return c;
}

/** le dernier mot n'est-il que commencé (au plus 60 % de ses sons) ? Au milieu d'un verset, c'est la découpe qui l'a interrompu */
export function commence(mots: Mot[], entendu: string): boolean {
  const n = mots.length - 1, r = attendu(mots, mots[n].k === 0 ? new Set([n]) : undefined), [a, z] = r.spans[n];
  let d = Infinity, q = a;
  for (let e = a; e <= z; e++) { const x = distance(r.phonemes.slice(0, e), entendu); if (x < d) { d = x; q = e; } }
  return q - a <= 0.6 * (z - a);
}

/** « ٱلْبُرُوجِ » enchaîné fait entendre sa voyelle ; sans voyelle ni rebond, c'est une pause dont la qalqala manque */
function voyelleFinale(m: Mot, r: Ref, i: number, heard: string): boolean {
  if (!forme(m, false, true, false, false)[0].endsWith('ڇ')) return true;
  const [a, z] = r.spans[i];
  let p = z - 1;
  while (p > a && !VOYELLES.has(r.phonemes[p])) p--;
  for (const [genre, i1, i2, j1, j2] of opcodes(r.phonemes, heard)) if (i1 <= p && p < i2) return genre === 'equal' || (genre === 'replace' && VOYELLES.has(heard[Math.min(j1 + p - i1, j2 - 1)]));
  return false;
}
const VOYELLES = new Set(['َ', 'ُ', 'ِ']);

function reciter(mots: Mot[], heard: string, back: number, margin: number, ouvert: boolean): Ref {
  const cache = new Map<string, Ref>();
  const lies = new Set<number>();
  const ref = (a: number, b: number) => {
    const c = `${a},${b}`;
    let r = cache.get(c);
    if (!r) { r = attendu(mots.slice(a, b), new Set([...lies].map((i) => i - a)), ouvert && b === mots.length); cache.set(c, r); }
    return r;
  };
  const cout = (phr: Decoupe) => distance(phr.map(([a, b]) => ref(a, b).phonemes).join(''), heard);
  let phr: Decoupe = [[0, mots.length]];
  let best = cout(phr);
  // versets enchaînés sans pause : la forme liée remplace la pause dès qu'elle ressemble plus à ce qui a été entendu
  for (let i = 1; i < mots.length; i++) {
    if (mots[i].k !== 0) continue;
    lies.add(i); cache.clear();
    const c = cout(phr);
    if (c < best && voyelleFinale(mots[i - 1], ref(0, mots.length), i - 1, heard)) best = c; else { lies.delete(i); cache.clear(); }
  }
  for (;;) {
    let meilleur: Decoupe | null = null, c = Infinity;
    phr.forEach(([a, b], i) => {
      for (let k = a + 1; k < b; k++) {
        for (let j = Math.max(a + 1, k - back); j <= k; j++) {
          const x: Decoupe = [...phr.slice(0, i), [a, k], [j, b], ...phr.slice(i + 1)];
          const cx = cout(x);
          if (cx < c || (cx === c && meilleur && comparer(x, meilleur) < 0)) { c = cx; meilleur = x; }
        }
      }
    });
    if (!meilleur || c > best - margin) break;
    best = c; phr = meilleur;
  }
  return joindre(phr.map(([a, b]) => [ref(a, b), a]));
}
