// « Méthodes » : des façons de retenir, chacune avec ses étapes, ce qui l'appuie, et l'endroit de l'app où l'essayer.
import { Panneau } from './Verre';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { METHODES, type Methode } from '../donnees/memoriser';
import { Chevron } from './icones';
import { Losange } from './Marge';

export function MemoMethodes({ essayer }: { essayer: (ou: NonNullable<Methode['essai']>['ou']) => void }) {
  const [ouverte, setOuverte] = useState<string | null>(null);
  const texte = { fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte } as const;
  return (
    <View style={{ paddingTop: 8 }}>
      <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 12 }}>N’essaie pas tout. Prends-en deux ou trois, garde celles qui marchent pour toi.</Text>
      <Panneau>
      {METHODES.map((m, rang) => {
        const ok = ouverte === m.id;
        return (
          <View key={m.id} style={{ borderTopWidth: rang ? 1 : 0, borderTopColor: C.trait }}>
            <Pressable onPress={() => setOuverte(ok ? null : m.id)} accessibilityRole="button" accessibilityState={{ expanded: ok }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, opacity: pressed ? 0.55 : 1 })}>
              <Text style={{ flex: 1, fontFamily: ok ? P.gras : P.demi, fontSize: 17, lineHeight: 23, color: ok ? C.cobalt : C.encre }}>{m.titre}</Text>
              <View style={{ transform: [{ rotate: ok ? '180deg' : '0deg' }] }}><Chevron couleur={ok ? C.cobalt : C.pale} /></View>
            </Pressable>
            {ok && (
              <View style={{ paddingBottom: 20, gap: 12 }}>
                <Text style={texte}>{m.intro}</Text>
                <View style={{ gap: 8 }}>
                  {m.etapes.map((e, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={{ paddingTop: 7 }}><Losange plein taille={8} /></View>
                      <Text style={{ ...texte, flex: 1 }}>{e}</Text>
                    </View>
                  ))}
                </View>
                <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.doux }}>{m.appui}</Text>
                {m.essai && (
                  <Pressable onPress={() => essayer(m.essai!.ou)} accessibilityRole="button" hitSlop={6} style={({ pressed }) => ({ paddingVertical: 4, opacity: pressed ? 0.6 : 1 })}>
                    <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.cobalt }}>{m.essai.titre} ›</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        );
      })}
      </Panneau>
    </View>
  );
}
