// Les maqams (essai) : les apprendre, les reconnaître à l'oreille, et voir lequel suit sa propre récitation. Éteint au départ : on
// l'allume dans les Réglages. La mélodie n'est jamais comptée comme une faute, et l'app ne note pas la beauté de la voix.
import { Panneau } from '../composants/Verre';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { POLICE_LIVRE } from '../composants/Livre';
import { Chevron } from '../composants/icones';
import { LecteurFlottant } from '../composants/Lecteur';
import { MaqamLecon } from '../composants/MaqamLecon';
import { MaqamOreille } from '../composants/MaqamOreille';
import { MaqamVoix } from '../composants/MaqamVoix';
import { Choix, EnTete, Partie } from '../composants/Marge';
import { MAQAMS } from '../donnees/maqams';
import { arreterExemple, choisirAigue, useMaqamsGardes } from '../lib/maqams';
import { fermerEcran } from '../lib/navigation';
import { useTheme } from '../lib/preferences';

type Onglet = 'apprendre' | 'oreille' | 'voix';

export default function Maqams() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const p = useLocalSearchParams<{ onglet?: Onglet; maqam?: string }>();
  const [onglet, setOnglet] = useState<Onglet>(p.onglet ?? 'apprendre');
  const [ouverte, setOuverte] = useState<string | null>(p.maqam ?? null);
  const g = useMaqamsGardes();
  const texte = { fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux } as const;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="Maqams" ar="المقامات" onFermer={() => { arreterExemple(); fermerEcran(); }} />
      <Choix<Onglet> role="tab" style={{ paddingHorizontal: 14, paddingTop: 12 }} valeur={onglet} onChoisir={(v) => { arreterExemple(); setOnglet(v); }}
        choix={[{ v: 'apprendre', t: 'Apprendre' }, { v: 'oreille', t: 'À l’oreille' }, { v: 'voix', t: 'Ma voix' }]} />
      <ScrollView key={onglet} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 120 }}>
        {onglet === 'apprendre' && (
          <>
            <Text style={{ ...texte, paddingHorizontal: 6, paddingBottom: 12 }}>
              Un maqam est une famille de mélodies : quelques notes, une note de repos où la phrase revient, et une couleur. Les récitateurs en utilisent surtout huit.
            </Text>
            <Panneau>
            {MAQAMS.map((m, rang) => {
              const ok = ouverte === m.id;
              return (
                <View key={m.id} style={{ borderTopWidth: rang ? 1 : 0, borderTopColor: C.trait }}>
                  <Pressable onPress={() => { arreterExemple(); setOuverte(ok ? null : m.id); }} accessibilityRole="button" accessibilityState={{ expanded: ok }}
                    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, opacity: pressed ? 0.55 : 1 })}>
                    <Text style={{ flex: 1, fontFamily: ok ? P.gras : P.demi, fontSize: 17, color: ok ? C.cobalt : C.encre }}>{m.nom}</Text>
                    <Text style={{ fontFamily: POLICE_LIVRE, fontSize: 19, color: ok ? C.cobalt : C.doux }}>{m.ar}</Text>
                    <View style={{ transform: [{ rotate: ok ? '180deg' : '0deg' }] }}><Chevron couleur={ok ? C.cobalt : C.pale} /></View>
                  </Pressable>
                  {ok && <MaqamLecon m={m} />}
                </View>
              );
            })}
            </Panneau>
            <Partie titre="La voix des exemples" />
            <Choix valeur={g.aigue ? 'aigue' : 'grave'} onChoisir={(v) => choisirAigue(v === 'aigue')} choix={[{ v: 'grave', t: 'Grave' }, { v: 'aigue', t: 'Aiguë' }]} />
            <Text style={{ ...texte, paddingTop: 8 }}>Les phrases sont fredonnées par l’app, sans instrument et sans les mots du Coran.</Text>
            <Partie titre="Avant de commencer" />
            <Text style={texte}>
              Les savants ne sont pas d’accord sur les maqams dans la récitation. Certains, comme Ibn Baz, ne l’autorisent pas. D’autres l’acceptent si les règles du tajwid sont respectées. Demande à quelqu’un de savoir en qui tu as confiance. Dans Salam, la mélodie n’est jamais comptée comme une faute.
            </Text>
          </>
        )}
        {onglet === 'oreille' && <MaqamOreille />}
        {onglet === 'voix' && <MaqamVoix ouvrir={(id) => { setOuverte(id); setOnglet('apprendre'); }} />}
      </ScrollView>
      <LecteurFlottant bas={30} />
    </SafeAreaView>
  );
}
