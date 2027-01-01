// « À savoir » : les notes courtes d'un verset ou d'une histoire. Fermées, on ne lit que leur titre ; un toucher ouvre la note.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { GENRES, type Note } from '../donnees/complements';
import { Chevron } from './icones';
import { orTexte } from './Marge';

/** un mot entre étoiles est en italique */
const riche = (t: string) => t.split('*').map((x, i) => (i % 2 ? <Text key={i} style={{ fontStyle: 'italic' }}>{x}</Text> : x));

export function ASavoir({ notes, ou, ouvrir }: { notes: Note[]; ou?: (n: Note) => string; ouvrir?: (n: Note) => void }) {
  const [ouvertes, setOuvertes] = useState<Set<number>>(new Set());
  if (!notes.length) return null;
  const basculer = (i: number) => setOuvertes((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <View>
      {notes.map((n, i) => {
        const ok = ouvertes.has(i);
        return (
          <View key={`${n.s}:${n.v}${n.titre}`} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.trait }}>
            {/* seul le titre est un bouton : VoiceOver lit la note et trouve le lien à part */}
            <Pressable onPress={() => basculer(i)} accessibilityRole="button" accessibilityState={{ expanded: ok }} accessibilityLabel={`${GENRES[n.genre]} : ${n.titre}`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: P.normal, fontSize: 13.5, color: orTexte() }}>{GENRES[n.genre]}{ou ? ` · ${ou(n)}` : ''}</Text>
                <Text style={{ fontFamily: P.demi, fontSize: 16, lineHeight: 21, color: C.encre }}>{n.titre}</Text>
              </View>
              <View style={{ transform: [{ rotate: ok ? '180deg' : '0deg' }] }}><Chevron couleur={ok ? C.cobalt : C.pale} /></View>
            </Pressable>
            {ok && (
              <View style={{ gap: 6, paddingBottom: 12 }}>
                <Text style={{ fontFamily: P.normal, fontSize: 15.5, lineHeight: 23, color: C.texte }}>{riche(n.texte)}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 13.5, lineHeight: 18, color: C.doux }}>{riche(n.source)}</Text>
                {ouvrir && (
                  <Pressable onPress={() => ouvrir(n)} accessibilityRole="link" style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 17, borderRadius: 22, marginTop: 4, backgroundColor: C.cobaltClair, opacity: pressed ? 0.7 : 1 })}>
                    <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Lire le passage</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        );
      })}
      <Text style={{ fontFamily: P.normal, fontSize: 13.5, lineHeight: 17, color: C.doux, paddingTop: 4 }}>Notes écrites pour Salam, chacune avec sa source.</Text>
    </View>
  );
}
