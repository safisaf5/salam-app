// Les polices du Coran dessinent hors de la largeur annoncée d'un mot : la queue d'un ر ou d'un ن, un tanwin, un signe de
// pause. Un mot seul dans sa boîte est alors coupé au bord. Mesuré sur tous les mots du Coran le 23.12.2026 (en cadratins, à
// gauche du mot) : 0,23 au plus en KFGQPC Hafs, 0,21 en Uthmanic Warsh, 0,52 dans les polices QCF page par page.
//   iOS : une marge intérieure, rendue par une marge négative, suffit.
//   Android : TextView coupe au contenu, marge intérieure exclue. On élargit donc le contenu avec des espaces insécables,
//   rendues elles aussi par une marge négative.
import type { TextStyle } from 'react-native';

// Dans les pages QCF, 13 mots sur 83 669 dépassent même de 0,53 à 1,77 : ces pages s'écrivent ligne par ligne (Livre.tsx).

/** ce qui dépasse, en cadratins */
export const DEPASSE = { texte: 0.23, qcf: 0.52 } as const;
/** largeur de l'espace insécable des polices KFGQPC Hafs et Uthmanic Warsh */
const ESPACE = 0.22;
const NB = '\u00A0';

export interface Bords { style: TextStyle; avant: string; apres: string }
/** marge à donner à un mot écrit en police de texte (Hafs ou Warsh), à la taille f */
export function bordsTexte(f: number, android: boolean): Bords {
  if (android) return { style: { marginHorizontal: -ESPACE * f }, avant: NB, apres: NB };
  const d = Math.ceil(f * DEPASSE.texte);
  return { style: { paddingHorizontal: d, marginHorizontal: -d }, avant: '', apres: '' };
}
