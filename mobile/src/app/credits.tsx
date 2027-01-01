// À propos : ce que l'app fait des données, puis les crédits (src/donnees/credits.ts) et les licences des logiciels
// (src/donnees/licences.json, écrit par scripts/credits.mjs).
import { Panneau } from '../composants/Verre';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { Bande, LigneB, TitrePartie } from '../composants/Carreaux';
import { AVIS, AVIS_AR, CREDITS, DONNEES, GRATUIT } from '../donnees/credits';
import { SENS } from '../composants/Marge';
import { fermerEcran } from '../lib/navigation';
import { useTheme } from '../lib/preferences';

interface Licences { paquets: { nom: string; licence: string; droits: string }[]; textes: Record<string, string> }
const texte = () => ({ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte } as const);

export default function Credits() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { partie } = useLocalSearchParams<{ partie?: string }>();
  const [licences, setLicences] = useState(false);
  const donnees = partie === 'donnees';
  return (
    <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <Bande haut={false} titre={donnees ? 'Tes données' : 'Crédits'} onFermer={fermerEcran} />
      <ScrollView contentContainerStyle={{ paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right, paddingTop: 16, paddingBottom: 40 + insets.bottom }}>
        {donnees ? DONNEES.map((d, i) => (
          <View key={d.titre}>
            <TitrePartie style={i ? undefined : { paddingTop: 0 }}>{d.titre}</TitrePartie>
            <Panneau style={{ paddingVertical: 15 }}><Text style={texte()}>{d.texte}</Text></Panneau>
          </View>
        )) : (
          <>
            <Panneau style={{ paddingVertical: 16 }}>
            <Text style={texte()}>{AVIS}</Text>
            <Text style={[texte(), { writingDirection: 'rtl', textAlign: 'right', marginVertical: 12 }]}>{AVIS_AR}</Text>
            <Text style={texte()}>{GRATUIT}</Text>
            </Panneau>
            {CREDITS.map((p) => (
              <View key={p.titre}>
                <TitrePartie>{p.titre}</TitrePartie>
                {!!p.intro && <Text style={[texte(), { fontSize: 14, lineHeight: 20, color: C.doux, paddingBottom: 6 }]}>{p.intro}</Text>}
                <Panneau>
                  {p.liste.map((c, i) => (
                    <LigneB key={c.nom} titre={c.nom} texte={`${c.texte}\n${c.licence}.`} derniere={i === p.liste.length - 1}
                      onPress={c.url ? () => { Linking.openURL(c.url!).catch(() => {}); } : undefined}
                      droite={c.url ? <Text style={{ fontFamily: P.gras, fontSize: 16, color: C.cobalt }}>{'\u2197\uFE0E'}</Text> : undefined} />
                  ))}
                </Panneau>
              </View>
            ))}
            <TitrePartie>Logiciels libres</TitrePartie>
            <Panneau>
              <LigneB titre="Voir la liste et les licences" texte="React Native, Expo et les autres bibliothèques de l’app." derniere onPress={() => setLicences(true)}
                droite={<Text style={{ fontFamily: P.gras, fontSize: 16, color: C.cobalt }}>›</Text>} />
            </Panneau>
          </>
        )}
      </ScrollView>
      {licences && <ListeLicences onFermer={() => setLicences(false)} />}
    </View>
  );
}

function ListeLicences({ onFermer }: { onFermer: () => void }) {
  const [l] = useState<Licences>(() => require('../donnees/licences.json'));   // lu seulement quand on l'ouvre
  const insets = useSafeAreaInsets();
  const [lu, setLu] = useState<string | null>(null);
  return (
    <Modal visible animationType="slide" supportedOrientations={SENS} onRequestClose={() => (lu ? setLu(null) : onFermer())}>
      <View style={{ flex: 1, backgroundColor: C.fondMenu }}>
        <Bande titre={lu ?? 'Licences'} onFermer={() => (lu ? setLu(null) : onFermer())} />
        {lu ? (
          <ScrollView contentContainerStyle={{ paddingTop: 20, paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, paddingBottom: 40 + insets.bottom }}>
            <Text selectable style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.texte }}>{l.textes[lu]}</Text>
          </ScrollView>
        ) : (
          <FlatList data={l.paquets} keyExtractor={(x) => x.nom} contentContainerStyle={{ paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, paddingBottom: 40 + insets.bottom }}
            renderItem={({ item }) => (
              <Pressable onPress={() => setLu(item.licence)} accessibilityRole="button" accessibilityHint="Lire la licence"
                style={({ pressed }) => ({ paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.trait, opacity: pressed ? 0.55 : 1 })}>
                <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>{item.nom}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>{item.licence}{item.droits ? `. ${item.droits}` : ''}</Text>
              </Pressable>
            )} />
        )}
      </View>
    </Modal>
  );
}
