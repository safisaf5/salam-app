// Un mot du Coran avec son signe de pause. La police Warsh du Complexe n'a pas trois des signes repris de Hafs (ۙ ۚ ۛ, 2 037
// mots) : le téléphone écrivait alors toute la dernière lettre du mot avec une police du système, plus grasse et d'un autre
// dessin. Ces signes s'écrivent donc à part, avec la police Hafs du Complexe, où ils ont la même forme. Le texte ne change pas.
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { ecrire, policePrete } from '../lib/polices';
import { POLICE_LIVRE } from './Livre';

const SIGNES_HAFS = /[\u06D9-\u06DB]+$/;
export function ecrireMot(riwaya: string | undefined, mot: string): ReactNode {
  const t = ecrire(riwaya, mot), i = riwaya === 'warsh' ? t.search(SIGNES_HAFS) : -1;
  return i < 0 ? t : <>{t.slice(0, i)}<Text style={{ fontFamily: policePrete(POLICE_LIVRE) }}>{t.slice(i)}</Text></>;
}
