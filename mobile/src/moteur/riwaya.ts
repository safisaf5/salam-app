// Reconnaître la lecture (Hafs ou Warsh) au début d'une récitation.
// Chaque souffle passe par les deux modèles. Ce que chacun entend est cherché dans tout le Coran des deux lectures,
// puis comparé au passage trouvé, sons répétés resserrés : seules comptent les vraies différences de texte (ibdal de
// la hamza, naql, sila du mim, malik/malik…). La longueur des madd ne compte pas : des imams Hafs (Minshawy) tirent
// les madd presque comme en Warsh, et le banc les prenait pour du Warsh.
// indice > 0 : le souffle ressemble plus à Warsh ; < 0 : plus à Hafs ; 0 : passage identique dans les deux lectures.
// Banc (tests/riwaya_seances.ts, 27 séances de récitants hors entraînement) : 12 décisions justes, aucune fausse,
// les autres restent indécises (sourates courtes sans différence de texte : la lecture choisie reste).
// Seuil 0,09 : la Fatiha Warsh ne diffère que par « malik » (0,10 sur le souffle du verset 4).
import { distance } from './levenshtein.ts';
import { chercher, resserrer, type Index } from './recherche.ts';

export type Lecture = 'hafs' | 'warsh';
export const SEUIL_RIWAYA = 0.09;
/** souffles porteurs d'indice au-delà desquels on cesse de chercher, et souffles en tout (coût : un modèle de plus) */
export const INDICES_MAX_RIWAYA = 8;
export const SOUFFLES_MAX_RIWAYA = 30;

/** écart de ce qui a été entendu avec le passage le plus proche du Coran de cette lecture */
export function ecartLecture(ix: Index, entendu: string): number | null {
  const c = chercher(ix, entendu, 3)[0];
  if (!c) return null;
  const q = resserrer(entendu), ref = resserrer(ix.mots.slice(c[1], c[2]).map((w) => w.ph).join(''));
  return distance(q, ref) / Math.max(1, ref.length);
}

/** entendu.hafs : sortie du modèle Hafs ; entendu.warsh : sortie du modèle Warsh. null si rien d'exploitable. */
export function indiceRiwaya(entendu: Record<Lecture, string>, index: Record<Lecture, Index>): number | null {
  let somme = 0;
  for (const m of ['hafs', 'warsh'] as const) {
    const h = ecartLecture(index.hafs, entendu[m]), w = ecartLecture(index.warsh, entendu[m]);
    if (h == null || w == null) return null;
    if (Math.min(h, w) > 0.35) return null;        // pas du Coran, ou trop mal entendu (pièce qui résonne) : pas un indice
    somme += h - w;
  }
  return somme;
}

/** cumul des indices d'une séance : la lecture à adopter, ou null tant que ce n'est pas clair */
export function trancher(cumul: number): Lecture | null {
  return cumul >= SEUIL_RIWAYA ? 'warsh' : cumul <= -SEUIL_RIWAYA ? 'hafs' : null;
}
