// Le verre : celui d'Apple sur iOS 26 et plus (il dévie la lumière de ce qui passe dessous), un flou teinté ailleurs. Sur
// Android, le flou a besoin de savoir ce qu'il floute : l'écran de lecture le lui donne (Floute). Sans flou possible, le verre
// est presque plein : on lit toujours ce qui est posé dessus.
import { createContext, useContext, useMemo, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, StyleSheet, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import Svg, { Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { C } from '../theme';

export const LIQUIDE = isLiquidGlassAvailable();
const ANDROID = Platform.OS === 'android';
const FLOU_ANDROID = ANDROID && Number(Platform.Version) >= 31;
type Vue = ComponentRef<typeof View>;
const Cible = createContext<{ ref: RefObject<Vue | null>; poser: (v: Vue | null) => void } | null>(null);

/** un écran où du verre flotte au-dessus d'un contenu qui défile */
export function EcranVerre({ children }: { children: ReactNode }) {
  // un état et non une simple référence : le flou ne lit sa cible qu'à son montage, souvent avant qu'elle existe
  const [vue, setVue] = useState<Vue | null>(null);
  return <Cible.Provider value={useMemo(() => ({ ref: { current: vue }, poser: setVue }), [vue])}>{children}</Cible.Provider>;
}
/** ce qui passe sous le verre de cet écran */
export function SousVerre({ children }: { children: ReactNode }) {
  const c = useContext(Cible);
  return FLOU_ANDROID && c ? <BlurTargetView ref={c.poser} style={{ flex: 1 }}>{children}</BlurTargetView> : <View style={{ flex: 1 }}>{children}</View>;
}

export function Verre({ children, style, rayon = 28, interactif, teinte, clair }: {
  children?: ReactNode; style?: StyleProp<ViewStyle>; rayon?: number; interactif?: boolean; teinte?: ColorValue;
  /** verre plus transparent, pour un bouton posé sur la mosaïque */
  clair?: boolean;
}) {
  const cible = useContext(Cible)?.ref;
  if (LIQUIDE) {
    // le verre suit le thème de l'app, pas l'apparence du téléphone : sinon il devenait noir dans une app claire. Sur une page
    // blanche il ne se voyait presque pas : une ombre légère et un bord très fin le détachent
    const verre = { glassEffectStyle: clair ? 'clear' : 'regular', colorScheme: C.sombre ? 'dark' : 'light', tintColor: teinte ?? (C.sombre ? 'rgba(40,64,98,0.55)' : 'rgba(255,255,255,0.35)') } as const;
    const ombre = { borderRadius: rayon, boxShadow: C.sombre ? '0 8px 24px rgba(0,0,0,0.35)' : '0 6px 22px rgba(20,38,80,0.15)' } as const;
    if (interactif) return <View style={ombre}><GlassView {...verre} isInteractive style={[{ borderRadius: rayon, overflow: 'hidden' }, style]}>{children}</GlassView></View>;
    return (
      <View style={[ombre, style]}>
        <GlassView {...verre} pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: rayon, overflow: 'hidden' }]} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: rayon, borderWidth: StyleSheet.hairlineWidth, borderColor: C.sombre ? 'rgba(255,255,255,0.16)' : 'rgba(20,38,80,0.12)' }]} />
        {children}
      </View>
    );
  }
  const flou = ANDROID ? FLOU_ANDROID && !!cible?.current : true;
  return (
    <View style={[{ borderRadius: rayon, shadowColor: C.ombre, shadowOpacity: C.sombre ? 0.4 : 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, backgroundColor: flou ? 'transparent' : C.verrePlein, elevation: ANDROID && !flou ? 6 : 0 }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: rayon, overflow: 'hidden' }]}>
        {flou && <BlurView tint={C.sombre ? 'dark' : 'light'} intensity={ANDROID ? 60 : 46} blurTarget={cible ?? undefined} blurMethod={FLOU_ANDROID ? 'dimezisBlurViewSdk31Plus' : undefined} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, { borderRadius: rayon, borderWidth: 1, borderColor: ANDROID && !C.sombre ? 'rgba(20,38,80,0.13)' : C.verreBord, backgroundColor: (ANDROID && teinte ? C.verrePlein : teinte) ?? (!flou ? 'transparent' : !ANDROID ? C.verre : C.sombre ? 'rgba(30,51,80,0.84)' : 'rgba(255,255,255,0.8)')   /* le flou d'Android est plus faible, et nul dans une fenêtre : un verre plus plein, sinon le Coran se lit à travers le texte */ }]} />
      </View>
      {children}
    </View>
  );
}

const ETOILE = 'M0 -19 L5.6 -13.4 L13.4 -13.4 L13.4 -5.6 L19 0 L13.4 5.6 L13.4 13.4 L5.6 13.4 L0 19 L-5.6 13.4 L-13.4 13.4 L-13.4 5.6 L-19 0 L-13.4 -5.6 L-13.4 -13.4 L-5.6 -13.4 Z';
const CROIX = 'M0 -17 L5 -5 L17 0 L5 5 L0 17 L-5 5 L-17 0 L-5 -5 Z', COEUR = 'M0 -7 L7 0 L0 7 L-7 0 Z';
const OR = '#c9a24a';
/** mosaïque de Fès : étoiles à huit branches et croix, bordées d'or. voile : hauteur, en haut, où elle s'efface (barre d'état) */
export function Zellige({ largeur, hauteur, voile = 0, filet = true }: { largeur: number; hauteur: number; voile?: number; filet?: boolean }) {
  const n = C.sombre, z = C.zellige;
  const etoile = (x: number, y: number, k: number) => (
    <G key={`${x}/${y}`} x={x} y={y}>
      <Path d={ETOILE} fill={n ? 'none' : z[k]} stroke={n ? OR : 'none'} strokeOpacity={0.34} strokeWidth={1} />
      <Path d={COEUR} fill={n ? 'none' : C.zelligeCoeur} stroke={n ? OR : 'none'} strokeOpacity={0.34} />
    </G>
  );
  const croix = (x: number, y: number) => <Path key={`c${x}/${y}`} x={x} y={y} d={CROIX} fill={n ? 'none' : C.zelligeCroix} stroke={OR} strokeOpacity={n ? 0.26 : 1} strokeWidth={0.9} />;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: largeur, height: hauteur, overflow: 'hidden', backgroundColor: C.fond }}>
      <Svg width={largeur} height={hauteur}>
        <Defs>
          <Pattern id="fes" width={112} height={112} patternUnits="userSpaceOnUse">
            {[etoile(0, 0, 0), etoile(112, 0, 0), etoile(0, 112, 0), etoile(112, 112, 0), etoile(56, 0, 1), etoile(56, 112, 1), etoile(0, 56, 2), etoile(112, 56, 2), etoile(56, 56, 3)]}
            {[croix(28, 28), croix(84, 28), croix(28, 84), croix(84, 84)]}
          </Pattern>
          <LinearGradient id="voile" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.fond} stopOpacity={0.94} /><Stop offset="0.72" stopColor={C.fond} stopOpacity={0.86} /><Stop offset="1" stopColor={C.fond} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={largeur} height={hauteur} fill="url(#fes)" />
        {voile > 0 && <Rect width={largeur} height={voile} fill="url(#voile)" />}
      </Svg>
      {filet && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: C.fond, borderTopWidth: 2, borderTopColor: OR, borderBottomWidth: 1, borderBottomColor: n ? '#6b5a30' : '#ecd9a8' }} />}
    </View>
  );
}

/** panneau d'un menu : surface unie posée sur le fond, coins ronds ; ce qu'il contient est séparé par des filets */
export function Panneau({ children, style, verre, filets }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; verre?: boolean;
  /** chaque ligne porte un filet en bas : on cache celui de la dernière */
  filets?: boolean;
}) {
  if (filets) children = <View style={{ overflow: 'hidden' }}><View style={{ marginBottom: -1 }}>{children}</View></View>;
  if (verre) return <Verre rayon={26} style={[{ paddingHorizontal: 18 }, style]}>{children}</Verre>;
  return (
    <View style={[{ borderRadius: 26, backgroundColor: C.panneau, borderWidth: 1, borderColor: C.panneauBord, paddingHorizontal: 18, shadowColor: C.ombre, shadowOpacity: C.sombre ? 0.25 : 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 5 } }, style]}>
      {children}
    </View>
  );
}
