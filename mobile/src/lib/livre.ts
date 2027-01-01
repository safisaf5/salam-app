// Réglage du Livre : tourner les pages (comme un livre arabe) ou les faire défiler de haut en bas (Quran.com, Tarteel).
// Gardé à part des préférences générales, dans livre.json.
import { useSyncExternalStore } from 'react';
import { ecrireJSON, lireJSON } from './stockage';

export type ModeLivre = 'pages' | 'defiler';
/** taille du texte : 1, la page entière du mushaf (15 lignes) ; au-delà, lettres agrandies et lignes refaites */
export const ZOOMS = [1, 1.15, 1.3, 1.5, 1.75];
const lu = lireJSON<{ mode?: ModeLivre; zoom?: number }>('livre.json');
let mode: ModeLivre = lu?.mode === 'defiler' ? 'defiler' : 'pages';
let zoom = ZOOMS.includes(lu?.zoom ?? 1) ? lu?.zoom ?? 1 : 1;
const abonnes = new Set<() => void>();

export function choisirModeLivre(m: ModeLivre) {
  mode = m;
  ecrireJSON('livre.json', { mode, zoom });
  abonnes.forEach((f) => f());
}
export const useModeLivre = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => mode);

export function choisirZoomLivre(z: number) {
  zoom = z;
  ecrireJSON('livre.json', { mode, zoom });
  abonnes.forEach((f) => f());
}
export const useZoomLivre = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => zoom);
