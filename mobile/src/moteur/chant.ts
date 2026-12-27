// « Répète après moi » : la mélodie chantée comparée à la phrase demandée. Chacun chante à sa hauteur et à son rythme : on cherche
// d'abord le décalage qui rapproche le mieux les deux mélodies, puis on regarde note par note. Seules les distances entre les notes comptent.
import { FPS } from './maqam.ts';
import type { Note } from './fredon.ts';

export interface NoteChantee { cents: number | null }          // écart à la note demandée ; null : pas entendue
export interface Chant { notes: NoteChantee[]; repos: number; justes: number }   // repos : en demi-tons MIDI
export const JUSTE = 35;                                        // cents : au-delà, un quart de ton (50) n'est plus à sa place

/** h : mélodie en demi-tons (50 par seconde, 0 sans note) ; cible : les notes demandées */
export function comparerChant(h: ArrayLike<number>, cible: Note[]): Chant | null {
  const pas = 5, u: number[] = [];
  for (let i = 0; i + pas <= h.length; i += pas) {
    const v: number[] = []; for (let k = i; k < i + pas; k++) if (h[k] > 0) v.push(h[k]);
    if (v.length >= 3) { v.sort((a, b) => a - b); u.push(v[v.length >> 1]); }
  }
  const ns = cible.filter((n) => !Number.isNaN(n.cents)), t: { c: number; n: number }[] = [];
  ns.forEach((x, n) => { for (let k = 0; k < Math.max(2, Math.round((x.duree * FPS) / pas)); k++) t.push({ c: x.cents / 100, n }); });
  if (u.length < Math.max(8, t.length * 0.3)) return null;
  const U = u.length, T = t.length, D = new Float64Array((U + 1) * (T + 1));
  const cout = (o: number) => {                                 // alignement dans le temps (DTW) pour un décalage donné
    D.fill(Infinity); D[0] = 0;
    for (let i = 1; i <= U; i++) for (let j = 1; j <= T; j++) {
      const d = Math.min(3, Math.abs(u[i - 1] - o - t[j - 1].c)), l = (i - 1) * (T + 1);
      D[i * (T + 1) + j] = d + Math.min(D[l + j - 1], D[l + j] + 0.02, D[i * (T + 1) + j - 1] + 0.02);
    }
    return D[U * (T + 1) + T];
  };
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
  let o = med(u) - med(t.map((x) => x.c)), mieux = Infinity;
  const c0 = o;
  for (let q = -7; q <= 7; q += 0.5) { const c = cout(c0 + q); if (c < mieux) { mieux = c; o = c0 + q; } }
  for (const p of [0.2, 0.05]) { const c1 = o; for (let q = -3; q <= 3; q++) { const c = cout(c1 + q * p); if (c < mieux) { mieux = c; o = c1 + q * p; } } }
  cout(o);
  const par: number[][] = ns.map(() => []);
  for (let i = U, j = T; i > 0 && j > 0;) {
    par[t[j - 1].n].push((u[i - 1] - o - t[j - 1].c) * 100);
    const l = (i - 1) * (T + 1), a = D[l + j - 1], b = D[l + j], c = D[i * (T + 1) + j - 1];
    if (a <= b && a <= c) { i--; j--; } else if (b <= c) i--; else j--;
  }
  const notes = par.map((v) => ({ cents: v.length ? Math.round(med(v)) : null }));
  // le décalage est remis sur la note de repos et les notes tenues : l'écart médian vaut zéro
  const centre = med(notes.filter((n) => n.cents !== null && Math.abs(n.cents) < 100).map((n) => n.cents!)) || 0;
  for (const n of notes) if (n.cents !== null) n.cents -= centre;
  return { notes, repos: o + centre / 100, justes: notes.filter((n) => n.cents !== null && Math.abs(n.cents) <= JUSTE).length };
}
