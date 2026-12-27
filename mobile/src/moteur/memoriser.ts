// Ce qui aide à retenir une sourate, tiré du texte lui-même : les versets qui reviennent (refrains), ceux qui commencent ou
// finissent pareil, la rime et ses exceptions, la première lettre de chaque verset, et les mots qui changent entre deux
// versets qui se ressemblent. Tout est compté dans la lecture ouverte (Hafs ou Warsh), rien n'est écrit à la main.
import type { Coran } from './coran.ts';

/** les lettres d'un mot, sans voyelles ni signes ; l'alif suscrit compte comme un alif, le siège d'une hamza comme sa lettre */
export function lettres(mot: string): string {
  return mot
    .replace(/[\u0649\u064A]\u0653?\u0670/g, '\u0649')          // ىٰ : l'alif suscrit se lit sur le ya
    .replace(/[\u0671\u0622\u0623\u0625\u0670\u0672\u0673\u0870-\u0882]/g, '\u0627')
    .replace(/[\u06D1\u06D2\u0649\u0626]/g, '\u064A').replace(/\u0624/g, '\u0648')
    .replace(/[^\u0621\u0627-\u063A\u0641-\u064A]/g, '')
    .replace(/\u0627+/g, '\u0627');
}
/** les lettres et les voyelles : deux mots pareils à l'écrit mais pas à l'oral restent différents. Le redoublement de la
 *  première lettre (liaison avec le mot d'avant) et la forme du tanwin ne comptent pas */
export function sons(mot: string): string {
  const v = mot.replace(/\u08F0/g, '\u064B').replace(/\u08F1/g, '\u064C').replace(/\u08F2/g, '\u064D').replace(/[^\u064B-\u0651]/g, '')
    .replace(/^\u0651/, '');
  const premiere = /^[^\u064B-\u0652]*\u0651/.test(mot);
  return `${lettres(mot)}|${premiere ? v.replace(/\u0651/, '') : v}`;
}
/** première lettre d'un mot, telle qu'on la montre seule : la hamza de tête se montre avec son alif */
export function premiereLettre(mot: string): string {
  const l = lettres(mot)[0] ?? '';
  return l === '\u0621' ? '\u0627' : l;
}

export interface Groupe { mots: string; versets: number[] }
/** lettre : ce qu'on entend dans ce bloc ; n et m sont une seule rime (الرحيم, العالمين), comme dans la récitation */
export interface Rime { lettre: string; de: number; a: number }
export interface Repere { v: number; lettre: string; mot: string; refrain: boolean }
export interface Plan {
  s: number; n: number;
  /** versets qui reviennent avec les mêmes mots, du plus fréquent au moins fréquent */
  refrains: Groupe[];
  debuts: Groupe[]; fins: Groupe[];
  /** la rime : la lettre la plus fréquente, sa part, et ce qui en sort (blocs à la suite) */
  rime: { lettre: string; part: number; blocs: Rime[] };
  reperes: Repere[];
}

const cle = (t: string[]) => t.map(sons).join(' ');

/** la lettre sur laquelle on s'arrête : le tanwin en « an » se dit « a », le ة se dit « h » */
export function rimeDe(mot: string): string {
  const m = mot.replace(/[^\u0621-\u063A\u0641-\u0651\u0670-\u0673\u0870-\u0882\u06D1\u06D2\u08F0-\u08F2]/g, '');
  if (/[\u064B\u08F0]/.test(m.slice(-3)) && !/\u0629/.test(m.slice(-3))) return '\u0627';
  const l = lettres(m), d = l[l.length - 1] ?? '';
  if (d === '\u0629') return '\u0647';
  // ى : un « a » après une fatha (الضحى), un « i » sinon
  if (d === '\u064A' && /\u064E[\u0651]?[\u0649\u06D2\u06D1\u064A]\u0653?\u0670?$/.test(m.replace(/[\u0652]/g, '')) && !/\u064A\u0652?$/.test(m)) return '\u0627';
  return d;
}

// mots trop ordinaires pour servir de repère à eux seuls, sauf quand ils ouvrent des versets tout proches
const ORDINAIRES = new Set('ان ما لا قال قالوا الذين من الا في ثم هو قل ام بل لو لم اذ الله و او'.split(' '));
const aLaSuite = (v: number[]) => (v[v.length - 1] - v[0] + 1) / v.length <= 3;
/** « wa » ou « fa » collé devant un mot qui ouvre aussi un autre verset de la sourate : le même repère (81:1 et 81:2) */
function sansLiaison(versets: { v: number; t: string[] }[]) {
  const ouvre = new Set(versets.map((x) => lettres(x.t[0])));
  return (mot: string) => { const l = lettres(mot); return /^[وف]../.test(l) && (ouvre.has(l.slice(1)) || ORDINAIRES.has(l.slice(1))) ? l.slice(1) : l; };
}

/** versets rassemblés par leurs premiers (ou derniers) mots : au moins `min` versets, avec le plus long morceau commun */
function groupes(versets: { v: number; t: string[] }[], fin: boolean, tailles: number[], min: number): Groupe[] {
  const tete = sansLiaison(versets);
  const suite = (t: string[], k: number) => (fin ? t.slice(-k).map(lettres) : [tete(t[0]), ...t.slice(1, k).map(lettres)]).join(' ');
  const tous: { k: number; g: { v: number; t: string[] }[] }[] = [];
  for (const k of tailles) {
    const par = new Map<string, { v: number; t: string[] }[]>();
    for (const x of versets) if (x.t.length > k) { const c = suite(x.t, k); par.set(c, [...(par.get(c) ?? []), x]); }
    for (const g of par.values()) {
      if (g.length < min || (k === 1 && ORDINAIRES.has(tete(g[0].t[0])) && !aLaSuite(g.map((x) => x.v)))) continue;
      tous.push({ k, g });
    }
  }
  // du plus parlant au moins parlant (beaucoup de versets, plusieurs mots) ; un groupe déjà couvert n'est pas répété
  tous.sort((a, b) => b.g.length * (b.k / (b.k + 1)) - a.g.length * (a.k / (a.k + 1)) || b.k - a.k);
  const pris = new Set<number>(), out: Groupe[] = [];
  for (const { k, g } of tous) {
    if (g.filter((x) => pris.has(x.v)).length > g.length / 2) continue;
    let n = k;
    const plusCourt = Math.min(...g.map((x) => x.t.length));
    while (n < plusCourt && new Set(g.map((x) => suite(x.t, n + 1))).size === 1) n++;
    for (const x of g) pris.add(x.v);
    // montré sans la liaison quand un des versets commence sans elle
    const m = g.reduce((a, b) => (lettres(b.t[0]).length < lettres(a.t[0]).length ? b : a));
    out.push({ mots: (fin ? m.t.slice(-n) : m.t.slice(0, n)).join(' '), versets: g.map((x) => x.v) });
  }
  return out.sort((a, b) => b.versets.length - a.versets.length || a.versets[0] - b.versets[0]);
}

export function plan(coran: Coran, s: number): Plan {
  const n = coran.nbVersets(s);
  const versets = Array.from({ length: n }, (_, i) => ({ v: i + 1, t: coran.verset(s, i + 1).t }));
  const memes = new Map<string, number[]>();
  for (const x of versets) memes.set(cle(x.t), [...(memes.get(cle(x.t)) ?? []), x.v]);
  const refrains = [...memes.values()].filter((g) => g.length > 1).map((g) => ({ mots: versets[g[0] - 1].t.join(' '), versets: g }))
    .sort((a, b) => b.versets.length - a.versets.length || a.versets[0] - b.versets[0]);
  const dansRefrain = new Set(refrains.flatMap((r) => r.versets));
  const autres = versets.filter((x) => !dansRefrain.has(x.v));
  const finales = versets.map((x) => rimeDe(x.t[x.t.length - 1]));
  const nm = finales.includes('ن') && finales.includes('م');
  const lettresRime = nm ? finales.map((l) => (l === 'ن' || l === 'م' ? 'نم' : l)) : finales;
  const compte = new Map<string, number>();
  for (const l of lettresRime) compte.set(l, (compte.get(l) ?? 0) + 1);
  const [lettre, combien] = [...compte].sort((a, b) => b[1] - a[1])[0];
  const blocs: Rime[] = [];
  lettresRime.forEach((l, i) => { const d = blocs[blocs.length - 1]; if (d && d.lettre === l) d.a = i + 1; else blocs.push({ lettre: l, de: i + 1, a: i + 1 }); });
  return {
    s, n, refrains,
    debuts: groupes(autres, false, [3, 2, 1], 3),
    fins: groupes(autres, true, [4, 3, 2], 3),
    rime: { lettre, part: combien / n, blocs },
    reperes: versets.map((x) => ({ v: x.v, lettre: premiereLettre(x.t[0]), mot: x.t[0], refrain: dansRefrain.has(x.v) })),
  };
}

/** les mots qui changent entre deux versets : place de chaque mot propre à l'un et à l'autre */
export function differences(a: string[], b: string[]): { a: Set<number>; b: Set<number> } {
  const x = a.map(sons), y = b.map(sons), L = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const da = new Set<number>(), db = new Set<number>();
  let i = 0, j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { i++; j++; }
    else if (j >= y.length || (i < x.length && L[i + 1][j] >= L[i][j + 1])) da.add(i++);
    else db.add(j++);
  }
  return { a: da, b: db };
}

/** le morceau à montrer de chaque verset : tout s'il est court ou presque pareil, sinon la partie commune et trois mots autour */
export function extraits(a: string[], b: string[]): { a: [number, number]; b: [number, number] } {
  const x = a.map(lettres), y = b.map(lettres);
  let m = 0, fi = 0, fj = 0, p = new Uint16Array(y.length + 1);
  x.forEach((c, i) => { const q = new Uint16Array(y.length + 1); y.forEach((d, j) => { if (c === d && (q[j + 1] = p[j] + 1) > m) { m = q[j + 1]; fi = i + 1; fj = j + 1; } }); p = q; });
  const d = differences(a, b), part = 1 - (d.a.size + d.b.size) / (a.length + b.length);
  if (part >= 0.6 || !m) return { a: [0, a.length], b: [0, b.length] };
  const large = (n: number, f: number): [number, number] => [f - m <= 4 ? 0 : f - m - 3, n - f <= 4 ? n : f + 3];
  return { a: large(a.length, fi), b: large(b.length, fj) };
}

/** où se trouvent ces mots (donnés par leurs lettres) dans un verset ; la liaison « wa » ou « fa » du premier est permise */
export function trouver(t: string[], cle: string): [number, number] | null {
  const l = t.map(lettres);
  for (const c of cle.split('|').map((x) => x.split(' ').map(lettres))) for (let i = 0; i + c.length <= l.length; i++) if ((l[i] === c[0] || (/^[وف]/.test(l[i]) && l[i].slice(1) === c[0])) && c.every((x, k) => k === 0 || l[i + k] === x)) return [i, i + c.length];
  return null;
}

export type Conseil = 'refrain' | 'recit' | 'rime' | 'semblables' | 'longs' | 'dun-trait' | 'lettres' | 'debuts';
/** les façons d'apprendre qui vont le mieux à cette sourate, trois au plus, de la plus parlante à la moins parlante.
 *  scenes : combien de récits elle contient ; paires : combien de versets elle a en commun avec d'autres */
export function conseils(p: Plan, mots: number[], scenes: number, paires: number): Conseil[] {
  const out: Conseil[] = [], moyenne = mots.reduce((a, b) => a + b, 0) / Math.max(1, p.n);
  if (p.refrains[0]?.versets.length >= 3) out.push('refrain');
  if (scenes >= 2) out.push('recit');
  const b = p.rime.blocs.length;
  if (b >= 2 && b <= 7 && p.n / b >= 3) out.push('rime');
  if (p.debuts[0]?.versets.length >= 4 && p.debuts[0].versets.length / p.n >= 0.2) out.push('debuts');
  if (moyenne >= 14 || (p.n <= 12 && moyenne >= 9)) out.push('longs');
  if (p.n <= 12 && moyenne < 9) out.push('dun-trait');
  if (paires >= 12) out.push('semblables');
  if (out.length < 2 && p.n > 12) out.push('lettres');
  return out.slice(0, 3);
}
