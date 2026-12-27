// Personnalisation : thème de couleurs (avec aperçu), couleur principale, couleur des fautes.
// Présentation « Carreaux » (piste B), comme les Réglages dont cet écran est la suite.
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { choisirTheme, useTheme } from '../lib/preferences';
import { ACCENTS, C, NOMS_COULEURS, P, ROUGES, THEMES, type Couleurs } from '../theme';
import { Bande, RAYON, TitrePartie } from '../composants/Carreaux';
import { fermerEcran } from '../lib/navigation';

function Apercu({ c }: { c: Couleurs }) {
  return (
    <View style={{ backgroundColor: c.fond, padding: 10, gap: 6 }}>
      <Text style={{ fontFamily: 'KFGQPCHafs', fontSize: 22, color: c.texte, textAlign: 'right', writingDirection: 'rtl' }}>
        ٱلْحَمْدُ <Text style={{ color: c.faute, textDecorationLine: 'underline' }}>لِلَّهِ</Text> <Text style={{ color: c.conseilTexte, backgroundColor: c.conseilFond }}>رَبِّ</Text> ٱلْعَـٰلَمِينَ
      </Text>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View style={{ backgroundColor: c.cobalt, borderRadius: RAYON, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 12, color: c.sombre ? c.fond : '#fff' }}>Réciter</Text>
        </View>
        <Text style={{ fontFamily: P.normal, fontSize: 12, color: c.doux }}>faute, conseil, bouton</Text>
      </View>
    </View>
  );
}

/** pastille de couleur en losange ; la choisie est cerclée d'encre */
function Pastille({ couleur, actif, onPress, label }: { couleur: string; actif: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: actif }} accessibilityLabel={label} hitSlop={4}
      style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 34, height: 34, transform: [{ rotate: '45deg' }], borderWidth: actif ? 2 : 0, borderColor: C.encre, padding: 3 }}>
        <View style={{ flex: 1, backgroundColor: couleur }} />
      </View>
    </Pressable>
  );
}

export default function Personnalisation() {
  const insets = useSafeAreaInsets();
  const [id, accent, rouge] = useTheme().split('|');
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.fond }} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
      <Bande sur="Réglages" titre="Personnalisation" onFermer={() => fermerEcran()} haut={false} />
      <View style={{ paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right }}>
        <TitrePartie>Thème</TitrePartie>
        <View style={{ gap: 4 }}>
          {THEMES.map((t) => {
            const actif = t.id === id;
            return (
              <Pressable key={t.id} onPress={() => choisirTheme({ theme: t.id })} accessibilityRole="radio" accessibilityState={{ checked: actif }} accessibilityLabel={`${t.nom}, ${t.texte}`}
                style={({ pressed }) => ({ borderRadius: RAYON, overflow: 'hidden', borderWidth: 1, borderColor: actif ? C.cobalt : C.trait, opacity: pressed ? 0.85 : 1 })}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: actif ? C.cobalt : C.fondDoux }}>
                  <Text style={{ fontFamily: P.gras, fontSize: 15, color: actif ? (C.sombre ? C.fond : '#fff') : C.encre }}>{t.nom}</Text>
                  <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 12.5, color: actif ? (C.sombre ? C.fond : '#dbe5f8') : C.doux }} numberOfLines={1}>{t.texte}</Text>
                </View>
                <Apercu c={t.c} />
              </Pressable>
            );
          })}
        </View>

        <TitrePartie>Couleur principale</TitrePartie>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Pastille couleur={theme.c.cobalt} actif={!accent} onPress={() => choisirTheme({ accent: null })} label={`Couleur du thème ${theme.nom}`} />
          {ACCENTS.filter((a) => a !== theme.c.cobalt).map((a) => <Pastille key={a} couleur={a} actif={accent === a} onPress={() => choisirTheme({ accent: a })} label={`Couleur ${NOMS_COULEURS[a]}`} />)}
        </View>

        <TitrePartie>Couleur des fautes</TitrePartie>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Pastille couleur={theme.c.faute} actif={!rouge} onPress={() => choisirTheme({ rouge: null })} label="Rouge du thème" />
          {ROUGES.filter((r) => r !== theme.c.faute).map((r) => <Pastille key={r} couleur={r} actif={rouge === r} onPress={() => choisirTheme({ rouge: r })} label={`Fautes en ${NOMS_COULEURS[r]}`} />)}
        </View>
        <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 19, color: C.doux, marginTop: 16 }}>
          La taille du texte et la mise en page se règlent dans Réglages.
        </Text>
      </View>
    </ScrollView>
  );
}
