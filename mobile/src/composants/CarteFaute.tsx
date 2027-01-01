// Une carte « À reprendre » : le mot en rouge, ce qui ne va pas, et deux boutons pour la fermer.
// « Corrigé » : le mot repasse en bleu. « Pas une faute » : idem, et l'avis part dans les retours avec le son.
import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';
import { C, P, policeDe } from '../theme';
import { ecrire } from '../lib/polices';
import { useRiwaya } from '../lib/preferences';
import type { Faute } from '../lib/recitation';

export function resume(f: Faute): string {
  if (!f.ok) return f.remarques[0] ?? 'à revoir';
  return f.conseils[0] ? `conseil : ${f.conseils[0]}` : 'conseil';
}

export function CarteFaute({ faute, onOuvrir, onCorrige, onPasFaute }: {
  faute: Faute; onOuvrir: () => void; onCorrige: () => void; onPasFaute: () => void;
}) {
  const riwaya = useRiwaya();
  const grave = !faute.ok;
  const fond = grave ? C.fauteFond : C.conseilFond;
  const bord = grave ? '#f5c2c5' : '#f3dd9b';
  const encre = grave ? C.faute : C.conseilTexte;
  const vibrer = (f: () => void) => () => { Haptics.selectionAsync().catch(() => {}); f(); };
  return (
    <View style={{ width: 232, backgroundColor: fond, borderRadius: 16, borderWidth: 1, borderColor: bord, overflow: 'hidden' }}>
      <Pressable onPress={onOuvrir} accessibilityRole="button" accessibilityLabel={`Écouter et corriger ${faute.texte}`}
        style={({ pressed }) => ({ paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, fontFamily: P.demi, fontSize: 13.5, color: C.doux }}>verset {faute.verset} · écouter ›</Text>
          <Text style={{ fontFamily: policeDe(riwaya), fontSize: 24, lineHeight: 46, color: encre }}>{ecrire(riwaya, faute.texte)}</Text>
        </View>
        <Text numberOfLines={2} style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.texte, minHeight: 36 }}>{resume(faute)}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: bord }}>
        <Choix couleur={C.cobalt} onPress={vibrer(onCorrige)} label="✓ Corrigé" a11y="Marquer corrigé" />
        <View style={{ width: 1, backgroundColor: bord }} />
        <Choix couleur={C.doux} onPress={vibrer(onPasFaute)} label="Pas une faute" a11y="Ce n'était pas une faute" />
      </View>
    </View>
  );
}

function Choix({ couleur, onPress, label, a11y }: { couleur: string; onPress: () => void; label: string; a11y: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={4}
      style={({ pressed }) => ({ flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(20,33,61,0.06)' : 'transparent' })}>
      <Text style={{ fontFamily: P.demi, fontSize: 14, color: couleur }}>{label}</Text>
    </Pressable>
  );
}
