// Récits du Coran : un petit dessin (animal, objet, lieu, jamais de personnage) au début de chaque passage qui raconte
// une histoire ; un toucher ouvre l'histoire, racontée simplement. Les passages sont notés en numérotation Hafs.
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { Losange, SENS, TeteFeuille } from './Marge';
import { DESSINS } from '../donnees/dessins';
import { RECITS, type Recit } from '../donnees/histoires';
import { versetWarsh } from '../donnees/warsh';

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');

const index = new Map<string, Recit[]>();          // "riwaya:s:v" -> récits qui commencent à ce verset
function recitsAu(s: number, v: number, riwaya: string): Recit[] {
  if (!index.size) for (const r of RECITS) for (const [ps, a] of r.passages) {
    for (const rw of ['hafs', 'warsh']) {
      const k = `${rw}:${ps}:${rw === 'warsh' ? versetWarsh(ps, a) : a}`;
      index.set(k, [...(index.get(k) ?? []), r]);
    }
  }
  return index.get(`${riwaya === 'warsh' ? 'warsh' : 'hafs'}:${s}:${v}`) ?? [];
}

/** les dessins des récits qui commencent dans ces versets ; rien s'il n'y en a pas */
export function PastillesRecit({ s, versets, riwaya }: { s: number; versets: number[]; riwaya: string }) {
  const [ouvert, setOuvert] = useState<Recit | null>(null);
  const liste = versets.flatMap((v) => recitsAu(s, v, riwaya));
  if (!liste.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 6, marginTop: 8 }}>
      {liste.map((r) => (
        <Pressable key={r.id} onPress={() => setOuvert(r)} accessibilityRole="button" accessibilityLabel={`Histoire : ${r.titre}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 12, paddingLeft: 4, paddingVertical: 4, borderRadius: 4, backgroundColor: C.fondDoux }}>
          {DESSINS[r.motif] ? <Image source={DESSINS[r.motif]} style={{ width: 34, height: 34 }} resizeMode="contain" /> : <View style={{ width: 4 }} />}
          <Text style={{ fontFamily: P.demi, fontSize: 13, color: C.encre }}>{r.titre}</Text>
        </Pressable>
      ))}
      {ouvert && <FeuilleRecit r={ouvert} onFermer={() => setOuvert(null)} />}
    </View>
  );
}

function FeuilleRecit({ r, onFermer }: { r: Recit; onFermer: () => void }) {
  const insets = useSafeAreaInsets();
  const ou = r.passages.map(([s, a, b]) => `${SOURATES[s - 1]?.nom ?? s} ${a}${b !== a ? `–${b}` : ''}`).join(' · ');
  return (
    <Modal visible transparent animationType="slide" supportedOrientations={SENS} onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.28)', justifyContent: 'flex-end' }}>
        {/* le fond qui ferme est à côté de la feuille, jamais autour : un bouton autour du texte l'empêche de défiler */}
        <Pressable style={{ flex: 1 }} onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer l’histoire" />
        <View style={{ maxHeight: '88%', backgroundColor: C.fond, borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingLeft: insets.left, paddingRight: insets.right }}>
          <TeteFeuille sur={ou} titre={r.titre} onFermer={onFermer} />
          <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 12, paddingBottom: 32 + insets.bottom, gap: 12 }}>
            {DESSINS[r.motif] && <Image source={DESSINS[r.motif]} style={{ width: 120, height: 120, alignSelf: 'center' }} resizeMode="contain" />}
            {r.texte.map((p, i) => (
              <Text key={i} style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 24, color: C.texte }}>{p}</Text>
            ))}
            {!!r.note && (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <View style={{ paddingTop: 6 }}><Losange plein taille={8} couleur={C.conseil} /></View>
                <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 13, lineHeight: 19, color: C.doux }}>À savoir : {r.note}</Text>
              </View>
            )}
            <Pressable onPress={() => { onFermer(); router.push({ pathname: '/histoires', params: { recit: r.id } }); }} accessibilityRole="link" hitSlop={8} style={{ paddingVertical: 6 }}>
              <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.cobalt }}>{r.passages.length > 1 ? `Lire les ${r.passages.length} passages` : 'Lire le passage'} ›</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
