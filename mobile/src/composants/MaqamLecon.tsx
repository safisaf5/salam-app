// La leçon d'un maqam : ce qu'il faut écouter, sa gamme, trois phrases à répéter, et des passages d'imams.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { GAMME, type FicheMaqam } from '../donnees/maqams';
import { recitantDe } from '../donnees/recitants';
import { degreA, fredonnerPhrase, jouerExemple } from '../lib/maqams';
import { useLecture } from '../lib/lecture';
import { Echelle } from './Melodie';
import { MaqamChanter } from './MaqamChanter';
import { Lecture } from './icones';
import { Intitule } from './Marge';

const SOURATES: { n: number; nom: string }[] = require('../donnees/sourates.json');
const Rond = () => <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center' }}><Lecture taille={13} /></View>;

export function MaqamLecon({ m }: { m: FicheMaqam }) {
  const l = useLecture(), titreGamme = `Gamme du ${m.nom}`;
  const actif = l.actif && !l.charge && l.titre === titreGamme ? degreA(GAMME, l.position) : null;
  const [erreur, setErreur] = useState(false);
  const texte = { fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte } as const;
  return (
    <View style={{ paddingBottom: 22, gap: 12 }}>
      <Text style={texte}>{m.resume} <Text style={{ color: C.doux }}>{m.ambiance}</Text></Text>
      <Echelle m={m} actif={actif} />
      <Pressable onPress={() => { fredonnerPhrase(m, GAMME, titreGamme).catch(() => {}); }} accessibilityRole="button" accessibilityLabel={`Écouter la gamme du ${m.nom}`}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
        <Rond />
        <Text style={{ flex: 1, fontFamily: P.demi, fontSize: 16, color: C.encre }}>Écouter la gamme</Text>
      </Pressable>
      <Text style={texte}>{m.oreille}</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 18, color: C.doux }}>En bas, les demi-tons d’un piano. Une note qui tombe entre deux traits est un quart de ton.</Text>

      <Intitule>Répète après moi</Intitule>
      <MaqamChanter m={m} />

      <Intitule>Chez un imam</Intitule>
      {m.exemples.map((e) => {
        const nom = recitantDe(e.recitant, 'hafs').nom, sourate = SOURATES.find((x) => x.n === e.s)?.nom ?? '';
        return (
          <Pressable key={`${e.s}:${e.v1}`} onPress={() => { setErreur(false); jouerExemple(e, nom).catch(() => setErreur(true)); }} accessibilityRole="button" accessibilityLabel={`Écouter ${nom}, ${sourate}, versets ${e.v1} à ${e.v2}`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
            <Rond />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{sourate}, versets {e.v1} à {e.v2}</Text>
              <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux }}>{nom} (Hafs)</Text>
            </View>
          </Pressable>
        );
      })}
      {erreur && <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.conseilTexte }}>Le son n’a pas pu être chargé. Il faut internet pour écouter les imams.</Text>}
      <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 18, color: C.doux }}>Passages repérés par l’app.</Text>
    </View>
  );
}
