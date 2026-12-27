// Tout le Coran en une seule liste de mots (pour suivre d'une sourate à l'autre), et le découpage du mushaf de
// Médine : 604 pages, 30 juz, 60 hizb (240 quarts). Données de pages : Tanzil (quran-data.js).
import type { Coran } from './coran.ts';
import { sourate, type MotSourate } from './direct.ts';

export interface Decoupage { page: [number, number][]; juz: [number, number][]; quart: [number, number][] }
export interface Mushaf {
  mots: MotSourate[];
  debutSourate: number[];                 // debutSourate[s] = place du 1er mot de la sourate s (1..114), [115] = fin
  place: (s: number, v: number) => number;  // place du 1er mot du verset s:v
  pageDe: (place: number) => number;      // 1..604
  bornesPage: (page: number) => [number, number];
  juzDe: (place: number) => number;
  hizbDe: (place: number) => number;      // 1..60
  nbPages: number;
}

export function construire(coran: Coran, d: Decoupage): Mushaf {
  const mots: MotSourate[] = [];
  const debutSourate: number[] = [0];
  const debutVerset = new Map<number, number>();
  for (let s = 1; s <= 114; s++) {
    debutSourate[s] = mots.length;
    for (const m of sourate(coran, s)) {
      if (m.i === 1) debutVerset.set(s * 1000 + m.v, mots.length);
      mots.push(m);
    }
  }
  debutSourate[115] = mots.length;
  const place = (s: number, v: number) => (s > 114 ? mots.length : debutVerset.get(s * 1000 + v) ?? debutSourate[s]);
  const debuts = (l: [number, number][]) => l.map(([s, v]) => place(s, v));
  const pages = debuts(d.page), juz = debuts(d.juz), quarts = debuts(d.quart);
  // dernier indice i tel que l[i] <= x
  const chercher = (l: number[], x: number) => { let lo = 0, hi = l.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (l[m] <= x) lo = m; else hi = m - 1; } return lo; };
  const nbPages = pages.length - 1;
  return {
    mots, debutSourate, place, nbPages,
    pageDe: (p) => Math.min(nbPages, chercher(pages, p) + 1),
    bornesPage: (n) => [pages[n - 1], pages[n] ?? mots.length],
    juzDe: (p) => Math.min(30, chercher(juz, p) + 1),
    hizbDe: (p) => Math.min(60, Math.floor(chercher(quarts, p) / 4) + 1),
  };
}
