// Réglage du Livre : tourner les pages (comme un livre arabe) ou les faire défiler de haut en bas (Quran.com, Tarteel).
// Gardé à part des préférences générales, dans livre.json.
import { useSyncExternalStore } from 'react';
import { ecrireJSON, lireJSON } from './stockage';

export type ModeLivre = 'pages' | 'defiler';
let mode: ModeLivre = lireJSON<{ mode?: ModeLivre }>('livre.json')?.mode === 'defiler' ? 'defiler' : 'pages';
const abonnes = new Set<() => void>();

export function choisirModeLivre(m: ModeLivre) {
  mode = m;
  ecrireJSON('livre.json', { mode });
  abonnes.forEach((f) => f());
}
export const useModeLivre = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => mode);
