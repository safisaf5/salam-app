// Signets et notes sur les versets, gardés sur le téléphone (notes.json, repris dans la sauvegarde). Rangés dans la
// numérotation Hafs : un signet posé en Warsh se retrouve au même endroit du texte quand on change de lecture.
import { useSyncExternalStore } from 'react';
import { versetHafs, versetWarsh } from '../donnees/warsh';
import { ecrireJSON, lireJSON } from './stockage';

export interface Marque { s: number; h: number; signet: boolean; note: string; quand: number }   // h : verset Hafs
let marques: Record<string, Marque> = lireJSON<Record<string, Marque>>('notes.json') ?? {};
const abonnes = new Set<() => void>();
const hafs = (riwaya: string, s: number, v: number) => (riwaya === 'warsh' ? versetHafs(s, v) : v);

export const marqueDe = (riwaya: string, s: number, v: number): Marque | undefined => marques[`${s}:${hafs(riwaya, s, v)}`];
export function marquer(riwaya: string, s: number, v: number, p: Partial<Pick<Marque, 'signet' | 'note'>>) {
  const h = hafs(riwaya, s, v), cle = `${s}:${h}`;
  const x: Marque = { ...(marques[cle] ?? { s, h, signet: false, note: '' }), ...p, quand: Date.now() };
  const n = { ...marques };
  if (x.signet || x.note.trim()) n[cle] = x; else delete n[cle];   // plus rien : le verset n'est plus marqué
  marques = n;
  ecrireJSON('notes.json', marques);
  abonnes.forEach((f) => f());
}
/** change à chaque signet posé ou note écrite */
export const useMarques = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => marques);
/** dans l'ordre du Coran, avec le numéro de verset de la lecture affichée */
export const listeMarques = (m: Record<string, Marque>, riwaya: string) => Object.values(m).sort((a, b) => a.s - b.s || a.h - b.h)
  .map((x) => ({ ...x, v: riwaya === 'warsh' ? versetWarsh(x.s, x.h) : x.h }));
