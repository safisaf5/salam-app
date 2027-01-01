// Notes courtes par verset (« À savoir ») : contexte, lieu, sens d'un mot, règle, verset qui répond, passage
// voisin de la Bible, signe, analyse. Tirées des livres de recherche
// de l'auteur, chacune avec sa source (scripts/complements.py). Notées en Hafs, retrouvées dans la numérotation ouverte.
import { versetsHafsDe } from './warsh.ts';
import type { Riwaya } from '../lib/preferences';

export type Genre = 'contexte' | 'lieu' | 'mot' | 'regle' | 'echo' | 'lecture' | 'histoire' | 'ecriture' | 'signe' | 'analyse';
export const GENRES: Record<Genre, string> = { contexte: 'Contexte', lieu: 'Lieu et traces', mot: 'Un mot', regle: 'Règle', echo: 'Ce qui lui répond', lecture: 'Bien lire', histoire: 'Récit', ecriture: 'Torah, Psaumes, Évangile', signe: 'Signe', analyse: 'Analyse' };
export interface Note { s: number; v: number; a: number; genre: Genre; titre: string; texte: string; source: string }
type Brute = [number, number, number, Genre, string, string, string];
export const NOTES: Note[] = (require('./complements.json') as Brute[]).map(([s, v, a, genre, titre, texte, source]) => ({ s, v, a, genre, titre, texte, source }));

const parSourate = new Map<number, Note[]>();
for (const n of NOTES) parSourate.set(n.s, [...(parSourate.get(n.s) ?? []), n]);
/** les notes d'un verset, dans la lecture ouverte */
export function notesDe(s: number, v: number, riwaya: Riwaya): Note[] {
  const hafs = riwaya === 'warsh' ? versetsHafsDe(s, v) : [v];
  return (parSourate.get(s) ?? []).filter((n) => hafs.some((h) => h >= n.v && h <= n.a));
}
/** les notes qui touchent des passages (numérotés en Hafs), sans doublon ; les règles restent sur leur verset */
export function notesDesPassages(passages: [number, number, number][]): Note[] {
  return NOTES.filter((n) => n.genre !== 'regle' && passages.some(([s, de, a]) => n.s === s && n.v <= a && n.a >= de));
}
