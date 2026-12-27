// La bulle au-dessus du micro : le nombre de mots à reprendre, de conseils et de versets mis de côté, ou un court message. Rien ne
// s'ouvre tout seul ; un toucher montre le détail, un autre le referme.
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { C, P } from '../theme';
import type { Faute } from '../lib/recitation';
import type { Riwaya } from '../lib/preferences';
import { TexteVerset } from './TexteVerset';

export interface FinSeance { justes: number; fautes: number; conseils: number }
const n = (x: number, un: string, plusieurs = `${un}s`) => `${x} ${x > 1 ? plusieurs : un}`;

export function Bulle({ fautes, fin, message, aTrier, riwaya, ouvrirFaute, ouvrirEnregistrements }: {
  fautes: Faute[]; fin: FinSeance | null; message: string; aTrier: number; riwaya: Riwaya;
  ouvrirFaute: (i: number) => void; ouvrirEnregistrements: () => void;
}) {
  const [detail, setDetail] = useState(false);
  const rouges = fautes.map((f, i) => ({ f, i })).filter((x) => !x.f.ok), conseils = fautes.map((f, i) => ({ f, i })).filter((x) => x.f.ok);
  if (!rouges.length && !conseils.length && !message && !aTrier && !fin) return null;
  const point = (c: string, x: number) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c }} />
      <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 14, color: C.encre }}>{x}</Text>
    </View>
  );
  const dit = [rouges.length ? n(rouges.length, 'mot à reprendre', 'mots à reprendre') : '', conseils.length ? n(conseils.length, 'conseil') : '', aTrier ? `${n(aTrier, 'verset')} à réécouter` : '', message].filter(Boolean).join(', ') || 'Aucune faute';
  const petit = { fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux } as const;
  return (
    <View style={{ marginHorizontal: 16, gap: 8, alignItems: 'flex-end' }}>
      {detail && (
        <View style={{ alignSelf: 'stretch', borderRadius: 14, padding: 14, gap: 12, backgroundColor: C.fond, borderWidth: 1, borderColor: C.trait }}>
          {!!message && <Text style={{ ...petit, color: C.texte }}>{message}</Text>}
          {fin && <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>{n(fin.justes, 'mot juste', 'mots justes')}{fin.fautes ? ` · ${fin.fautes} à reprendre` : ' · aucune faute'}{fin.conseils ? ` · ${n(fin.conseils, 'conseil')}` : ''}</Text>}
          {rouges.length + conseils.length > 0 && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {[...rouges, ...conseils].slice(0, 30).map(({ f, i }) => (
                  <Pressable key={f.place} onPress={() => { setDetail(false); ouvrirFaute(i); }} accessibilityRole="button" accessibilityLabel={`Verset ${f.verset}, ${f.ok ? 'conseil' : 'à reprendre'}, ouvrir`}
                    style={({ pressed }) => ({ borderRadius: 8, paddingHorizontal: 12, paddingBottom: 4, alignItems: 'center', backgroundColor: f.ok ? C.conseilFond : C.fauteFond, opacity: pressed ? 0.6 : 1 })}>
                    <TexteVerset mots={[f.texte]} riwaya={riwaya} taille={22} centre style={{ color: f.ok ? C.conseilTexte : C.faute }} />
                    <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.normal, fontSize: 12, color: C.doux }}>v. {f.verset}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={{ ...petit, fontSize: 13 }}>Touche un mot pour l’entendre et voir ce qui ne va pas. S’il était juste, dis-le : il repasse en bleu.</Text>
            </>
          )}
          {aTrier > 0 && (
            <Pressable onPress={() => { setDetail(false); ouvrirEnregistrements(); }} accessibilityRole="link" hitSlop={6}>
              <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{n(aTrier, 'verset réussi', 'versets réussis')} à réécouter ›</Text>
            </Pressable>
          )}
        </View>
      )}
      <Pressable onPress={() => setDetail((x) => !x)} accessibilityRole="button" accessibilityState={{ expanded: detail }} accessibilityLabel={dit} accessibilityHint="Montre le détail" accessibilityLiveRegion="polite" hitSlop={8}
        style={({ pressed }) => ({ minHeight: 34, maxWidth: '86%', borderRadius: 17, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: detail ? C.cobaltClair : C.fond, borderWidth: 1, borderColor: C.trait,
          opacity: pressed ? 0.7 : 1, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3 })}>
        {rouges.length > 0 && point(C.faute, rouges.length)}
        {conseils.length > 0 && point(C.conseil, conseils.length)}
        {aTrier > 0 && point(C.cobalt, aTrier)}
        {!!message && <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={{ flexShrink: 1, fontFamily: P.normal, fontSize: 14, color: C.encre }}>{message}</Text>}
        {!message && !rouges.length && !conseils.length && !aTrier && <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Sans faute</Text>}
      </Pressable>
    </View>
  );
}
