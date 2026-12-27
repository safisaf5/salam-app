// Un mot coloré touché : ce que veut dire chaque couleur, et ce qu'il faut faire en le récitant.
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { SENS_SIGNES } from '../donnees/lecons';
import { C, P, POLICE_WARSH } from '../theme';
import { useRiwaya } from '../lib/preferences';
import { ecrireMot } from './ecriture';
import { POLICE_LIVRE } from './Livre';
import { Filet, Losange, SENS } from './Marge';
import { explicationsDe, TEINTES, type Couleur } from '../moteur/tajwid';

export function FeuilleTajwid({ parts, onFermer }: { parts: { t: string; c: Couleur | null }[]; onFermer: () => void }) {
  const riwaya = useRiwaya();
  const insets = useSafeAreaInsets();
  const EXPLICATIONS = explicationsDe(riwaya);
  const couleurs = [...new Set(parts.map((p) => p.c).filter((c): c is Couleur => !!c))];
  // signes du mushaf portés par le mot (pause, sakta, petit mîm…) : ce qu'ils demandent
  const texte = parts.map((p) => p.t).join('');
  const signes = Object.keys(SENS_SIGNES).filter((s) => s.length === 1 && texte.includes(s) && s !== '\u0670' && s !== '\u0653');
  const fiche = (id: string) => { onFermer(); router.push({ pathname: '/lecons', params: { fiche: id } }); };
  return (
    <Modal visible transparent animationType="fade" supportedOrientations={SENS} onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.28)', justifyContent: 'flex-end' }}>
        <Pressable onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer" style={{ flex: 1 }} />
        <ScrollView style={{ flexGrow: 0, flexShrink: 1, maxHeight: '88%', backgroundColor: C.fond, borderTopLeftRadius: 14, borderTopRightRadius: 14 }}
          contentContainerStyle={{ paddingLeft: 22 + insets.left, paddingRight: 22 + insets.right, paddingTop: 10, paddingBottom: 40, gap: 16 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: C.trait }} />
          <Text style={{ fontFamily: riwaya === 'warsh' ? POLICE_WARSH : POLICE_LIVRE, fontSize: 48, lineHeight: 96, textAlign: 'center', color: C.texte }}>
            {parts.map((p, i) => <Text key={i} style={p.c ? { color: TEINTES[p.c] } : undefined}>{ecrireMot(riwaya, p.t)}</Text>)}
          </Text>
          <Filet style={{ marginTop: -6 }} />
          {couleurs.map((c) => (
            <View key={c} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ paddingTop: 6, paddingHorizontal: 2 }}><Losange plein taille={11} couleur={TEINTES[c]} /></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 17, color: C.encre }}>{EXPLICATIONS[c].titre}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: C.doux, writingDirection: 'ltr' }}>{EXPLICATIONS[c].regle}</Text>
                <Text style={{ fontFamily: P.demi, fontSize: 15, lineHeight: 21, color: C.encre, writingDirection: 'ltr' }}>{EXPLICATIONS[c].faire}</Text>
              </View>
            </View>
          ))}
          {signes.map((s) => (
            <View key={s} style={{ flexDirection: 'row', gap: 12 }}>
              <Text style={{ fontFamily: POLICE_LIVRE, fontSize: 24, lineHeight: 30, width: 28, textAlign: 'center', color: C.cobalt }}>{`ـ${s}ـ`}</Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 17, color: C.encre }}>{SENS_SIGNES[s].titre}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: C.doux, writingDirection: 'ltr' }}>{SENS_SIGNES[s].texte}</Text>
              </View>
            </View>
          ))}
          <Pressable onPress={() => fiche(signes.length && !couleurs.length ? 'pauses' : couleurs.some((c) => c === 'lazim' || c === 'wajib' || c === 'jaiz') ? 'madd' : couleurs.includes('muet') ? 'hamza' : 'signes')} hitSlop={8} accessibilityRole="link" style={{ borderTopWidth: 1, borderTopColor: C.trait, paddingTop: 14 }}>
            <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Voir les fiches pour apprendre ›</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}
