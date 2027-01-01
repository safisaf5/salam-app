// Un mot du Coran tel qu'il s'affiche, avec son signe de pause. Le texte ne change pas (voir src/moteur/ecriture.ts).
import type { ReactNode } from 'react';
import { Platform, Text } from 'react-native';
import { ecrire, policePrete } from '../lib/polices';
import { lier } from '../moteur/ecriture';
import { POLICE_LIVRE } from './Livre';

/** les morceaux colorés d'un mot, prêts à afficher : sur Android, leurs lettres restent liées */
export const morceaux = <T extends { t: string }>(parts: T[]): T[] => (Platform.OS === 'android' ? lier(parts) : parts);

// La police Warsh du Complexe n'a pas trois signes de pause du mushaf Hafs (ۙ ۚ ۛ). Le mushaf Warsh n'emploie que ۖ ; si un de ces
// signes venait quand même dans le texte, il s'écrirait à part, avec la police Hafs, plutôt que de faire changer de police toute
// la dernière lettre du mot. On les cherche avant la réécriture de la police de secours, qui ne les connaît pas.
const SIGNES_HAFS = /[\u06D9-\u06DB]+$/;
export function ecrireMot(riwaya: string | undefined, mot: string): ReactNode {
  const i = riwaya === 'warsh' ? mot.search(SIGNES_HAFS) : -1;
  return i < 0 ? ecrire(riwaya, mot) : <>{ecrire(riwaya, mot.slice(0, i))}<Text style={{ fontFamily: policePrete(POLICE_LIVRE) }}>{mot.slice(i)}</Text></>;
}
