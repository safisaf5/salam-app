// Apprendre : les signes du mushaf et les règles de base, avec des exemples du Coran qu'on peut ouvrir,
// puis des sites pour aller plus loin.
import { Panneau } from '../composants/Verre';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { POLICE_LIVRE, versQPC } from '../composants/Livre';
import { FICHES, LIENS, type Exemple } from '../donnees/lecons';
import { allerA, useMaqams, useRiwaya, useTheme } from '../lib/preferences';
import { versetWarsh } from '../donnees/warsh';
import { Chevron } from '../composants/icones';
import { EnTete, Partie } from '../composants/Marge';
import { fermerEcran } from '../lib/navigation';

// un signe seul (ۘ, ٰ…) se pose sur une lettre : on le montre sur une espace insécable (sur un trait d'allongement, il était barré)
const montrerSigne = (s: string) => s.split(' ').map((x) => (/^[ؐ-ًؚ-ٰٟۖ-ۭ]/.test(x) ? `\u00A0${x}\u00A0` : x)).join('  ');

function ExempleAr({ e }: { e: Exemple }) {
  const [s, v] = e.ref.split(':').map(Number);
  const riwaya = useRiwaya();     // les exemples sont notés en Hafs
  return (
    <Pressable onPress={() => { allerA(s, riwaya === 'warsh' ? versetWarsh(s, v) : v); router.dismissAll(); }} accessibilityRole="button" accessibilityLabel={`Ouvrir le verset ${e.ref}`}
      style={({ pressed }) => ({ backgroundColor: pressed ? C.cobaltClair : C.fondDoux, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 })}>
      <Text style={{ fontFamily: POLICE_LIVRE, fontSize: 26, lineHeight: 52, color: C.texte, textAlign: 'right', writingDirection: 'rtl' }}>{versQPC(e.ar)}</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>
        <Text style={{ fontFamily: P.demi, color: C.cobalt }}>{e.ref}</Text>{e.note ? `  ${e.note}` : ''}
      </Text>
    </Pressable>
  );
}

export default function Lecons() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const { fiche } = useLocalSearchParams<{ fiche?: string }>();
  const [ouverte, setOuverte] = useState<string | null>(fiche ?? null);
  const maqams = useMaqams();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="Apprendre" ar="أحكام التلاوة" onFermer={() => fermerEcran()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 48 }}>
        <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, paddingHorizontal: 6, paddingBottom: 12 }}>
          Les signes du mushaf et les règles à connaître pour bien réciter. Touche un exemple pour l’ouvrir dans le texte.
        </Text>
        <Panneau>
        {FICHES.map((f, rang) => {
          const ok = ouverte === f.id;
          return (
            <View key={f.id} style={{ borderTopWidth: rang ? 1 : 0, borderTopColor: C.trait }}>
              <Pressable onPress={() => setOuverte(ok ? null : f.id)} accessibilityRole="button" accessibilityState={{ expanded: ok }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, opacity: pressed ? 0.55 : 1 })}>
                <Text style={{ flex: 1, fontFamily: ok ? P.gras : P.demi, fontSize: 17, color: ok ? C.cobalt : C.encre }}>{f.titre}</Text>
                <Text style={{ fontFamily: POLICE_LIVRE, fontSize: 19, color: ok ? C.cobalt : C.doux }}>{f.ar}</Text>
                <View style={{ transform: [{ rotate: ok ? '180deg' : '0deg' }] }}><Chevron couleur={ok ? C.cobalt : C.pale} /></View>
              </Pressable>
              {ok && (
                <View style={{ paddingBottom: 20, gap: 16 }}>
                  <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>{f.intro}</Text>
                  {f.points.map((p, i) => (
                    <View key={i} style={{ gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.trait, paddingTop: i ? 14 : 0 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        {p.signe ? (
                          <View style={{ minWidth: 56, height: 56, paddingHorizontal: 6, borderRadius: 16, backgroundColor: C.fondDoux, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                            <Text style={{ fontFamily: POLICE_LIVRE, fontSize: 40, lineHeight: 72, color: C.cobalt, transform: [{ translateY: -12 }] }}>{versQPC(montrerSigne(p.signe))}</Text>
                          </View>
                        ) : null}
                        <Text style={{ flex: 1, fontFamily: P.demi, fontSize: 16, color: C.encre }}>{p.titre}</Text>
                      </View>
                      <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.doux, writingDirection: 'ltr' }}>{p.texte}</Text>
                      {p.exemples?.map((e, k) => <ExempleAr key={k} e={e} />)}
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
        </Panneau>

        {maqams && (
          <Pressable onPress={() => router.push('/maqams')} accessibilityRole="link"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 26, backgroundColor: C.panneau, opacity: pressed ? 0.55 : 1 })}>
            <Text style={{ flex: 1, fontFamily: P.demi, fontSize: 17, color: C.encre }}>Les maqams (essai)</Text>
            <Text style={{ fontFamily: POLICE_LIVRE, fontSize: 19, color: C.doux }}>المقامات</Text>
            <View style={{ transform: [{ rotate: '-90deg' }] }}><Chevron couleur={C.pale} /></View>
          </Pressable>
        )}

        <Partie titre="Aller plus loin" />
        <Panneau>
        {LIENS.map((l, rang) => (
          <Pressable key={l.url} onPress={() => Linking.openURL(l.url)} accessibilityRole="link"
            style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: rang ? 1 : 0, borderTopColor: C.trait, gap: 3, opacity: pressed ? 0.55 : 1 })}>
            <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.cobalt }}>{l.titre + ' \u2197\uFE0E'}</Text>
            <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>{l.texte}</Text>
          </Pressable>
        ))}
        </Panneau>
        <Text style={{ fontFamily: P.normal, fontSize: 13.5, lineHeight: 17, color: C.doux, marginTop: 14 }}>
          Sujets repris des affiches d’Arabic101 (arabic101.org). Textes et exemples réécrits pour Salam.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
