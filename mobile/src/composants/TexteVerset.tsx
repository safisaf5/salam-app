// Des mots du Coran dans la police de la lecture ouverte, avec certains mots en couleur (ceux qui changent entre deux versets).
import { Fragment } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { C, POLICE_WARSH } from '../theme';
import { policePrete, usePolicesTexte } from '../lib/polices';
import { ecrireMot } from './ecriture';
import { POLICE_LIVRE, versQPC } from './Livre';

/** de, a : ne montrer que ces mots, avec « … » de chaque côté coupé */
export function TexteVerset({ mots, riwaya, taille = 25, marques, couleur, de = 0, a = mots.length, centre, lignes, style }: {
  mots: string[]; riwaya: 'hafs' | 'warsh'; taille?: number; marques?: Set<number>; couleur?: string; de?: number; a?: number; centre?: boolean; lignes?: number; style?: StyleProp<TextStyle>;
}) {
  usePolicesTexte();
  const hafs = riwaya !== 'warsh';
  return (
    <Text numberOfLines={lignes} style={[{ fontFamily: policePrete(hafs ? POLICE_LIVRE : POLICE_WARSH), fontSize: taille, lineHeight: Math.round(taille * 1.95), color: C.texte, textAlign: centre ? 'center' : 'right', writingDirection: 'rtl' }, style]}>
      {de > 0 ? '… ' : ''}
      {mots.slice(de, a).map((m, i) => (
        <Fragment key={i}>{i ? ' ' : ''}<Text style={marques?.has(de + i) ? { color: couleur ?? C.cobalt } : undefined}>{hafs ? versQPC(m) : ecrireMot('warsh', m)}</Text></Fragment>
      ))}
      {a < mots.length ? ' …' : ''}
    </Text>
  );
}
