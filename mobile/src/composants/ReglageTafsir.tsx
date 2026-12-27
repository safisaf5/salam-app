// Réglage du tafsir : l'affiche ou non dans la feuille d'un verset.
// Présenté comme le reste des Réglages (piste B, carreaux).
import { useState } from 'react';
import { Switch, Text, TextInput, View } from 'react-native';
import { C, P } from '../theme';
import { activerTafsir, choisirServeurTafsir, choisirVersionTafsir, oublierTafsir, TAFSIR_LIVRE, useReglageTafsir, VERSIONS_TAFSIR } from '../lib/tafsir';
import { Carreaux, LigneB, RAYON, TitrePartie } from './Carreaux';

export function ReglageTafsir() {
  const r = useReglageTafsir();
  const [serveur, setServeur] = useState(r.serveur);
  return (
    <>
      <TitrePartie>Tafsir</TitrePartie>
      <View style={{ borderTopWidth: 1, borderTopColor: C.trait }}>
        <LigneB titre="Tafsir d’Ibn Kathir" derniere
          texte={r.actif ? 'En français, sans Internet. Touche le numéro d’un verset, ou appuie longuement sur un mot, puis « Lire le tafsir ».' : 'En français, sans Internet.'}
          droite={<Switch thumbColor="#ffffff" value={r.actif} onValueChange={activerTafsir} trackColor={{ true: C.cobalt, false: C.trait }} accessibilityLabel="Tafsir d’Ibn Kathir" />} />
      </View>
      {r.actif && VERSIONS_TAFSIR.length > 1 && (
        <View style={{ gap: 12, marginTop: 10 }}>
          <Carreaux petit valeur={r.version} onChoisir={choisirVersionTafsir} choix={VERSIONS_TAFSIR.map((x) => ({ v: x.id, t: x.nom }))} />
          {!TAFSIR_LIVRE && r.version !== 'neuf' && <View style={{ gap: 4 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 13, color: C.doux }}>Adresse du serveur</Text>
            <TextInput underlineColorAndroid="transparent" value={serveur} onChangeText={setServeur} onEndEditing={() => { choisirServeurTafsir(serveur); oublierTafsir(); }}
              autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…/tafsir" placeholderTextColor={C.doux}
              style={{ fontFamily: P.normal, fontSize: 14, color: C.encre, backgroundColor: C.fondDoux, borderRadius: RAYON, paddingHorizontal: 10, paddingVertical: 10 }} />
          </View>}
        </View>
      )}
    </>
  );
}
