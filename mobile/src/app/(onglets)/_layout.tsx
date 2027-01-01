// Le menu de l'app : trois onglets dans une barre de verre. Coran : où aller, quoi réviser,
// comment mémoriser. Parcours : histoires, avancement, séances. Réglages. On passe de l'un à l'autre en glissant le doigt ou
// en touchant la barre ; la pastille suit le doigt. Le micro ramène au texte.
import { TopTabs } from 'expo-router/js-top-tabs';
import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Livre, Micro, Parcours, Reglages } from '../../composants/icones';
import { Verre } from '../../composants/Verre';
import { revenirAuTexte } from '../../lib/navigation';
import { useTheme } from '../../lib/preferences';
import { C, P } from '../../theme';

const ONGLETS = [
  { nom: 'sourates', titre: 'Coran', Icone: Livre },
  { nom: 'parcours', titre: 'Parcours', Icone: Parcours },
  { nom: 'reglages', titre: 'Réglages', Icone: Reglages },
];

interface Etat { index: number; routes: { name: string; key: string }[] }
function Barre({ state, position, aller }: { state: Etat; position: Animated.AnimatedInterpolation<number>; aller: (cle: string) => void }) {
  const insets = useSafeAreaInsets();
  const [large, setLarge] = useState(0);        // place des trois onglets
  const ouvert = state.routes[state.index]?.name, part = large / ONGLETS.length;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 12 + insets.left, right: 12 + insets.right, bottom: Math.max(10, insets.bottom - 8), flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Verre rayon={34} style={{ flex: 1, height: 68, justifyContent: 'center', paddingHorizontal: 6 }}>
        <View accessibilityRole="tablist" onLayout={(e) => setLarge(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center' }}>
          {large > 0 && (
            <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: part, height: 56, borderRadius: 28, backgroundColor: C.cobaltClair,
              transform: [{ translateX: position.interpolate({ inputRange: [0, ONGLETS.length - 1], outputRange: [0, part * (ONGLETS.length - 1)], extrapolate: 'clamp' }) }] }} />
          )}
          {ONGLETS.map(({ nom, titre, Icone }) => {
            const actif = nom === ouvert, c = actif ? C.cobalt : C.encre;
            return (
              <Pressable key={nom} onPress={() => { const r = state.routes.find((x) => x.name === nom); if (r) aller(r.key); }} accessibilityRole="tab" accessibilityState={{ selected: actif }} accessibilityLabel={titre}
                style={({ pressed }) => ({ flex: 1, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
                <Icone taille={23} couleur={c} />
                <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: actif ? P.gras : P.demi, fontSize: 13, color: c }}>{titre}</Text>
              </Pressable>
            );
          })}
        </View>
      </Verre>
      <Pressable onPress={revenirAuTexte} accessibilityRole="button" accessibilityLabel="Revenir au texte et réciter"
        style={({ pressed }) => ({ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cobalt, opacity: pressed ? 0.85 : 1, shadowColor: C.ombre, shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 })}>
        <Micro taille={27} couleur={C.sombre ? C.fond : '#fff'} />
      </Pressable>
    </View>
  );
}

export default function Onglets() {
  useTheme();
  // l'onglet demandé s'ouvre tout de suite ; les deux autres se préparent juste après, pour ne jamais glisser vers une page vide
  const [voisins, setVoisins] = useState(0);
  useEffect(() => { const t = setTimeout(() => setVoisins(2), 350); return () => clearTimeout(t); }, []);
  return (
    <TopTabs tabBarPosition="bottom" backBehavior="none" tabBar={(p) => <Barre state={p.state} position={p.position} aller={p.jumpTo} />}
      screenOptions={{ lazy: true, lazyPreloadDistance: voisins, lazyPlaceholder: () => <View style={{ flex: 1, backgroundColor: C.fondMenu }} />, sceneStyle: { backgroundColor: C.fondMenu } }}>
      {ONGLETS.map((o) => <TopTabs.Screen key={o.nom} name={o.nom} options={{ title: o.titre }} />)}
    </TopTabs>
  );
}
