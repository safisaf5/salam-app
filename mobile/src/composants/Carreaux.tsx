// « Carreaux » (piste B, choisie le 18.12.2026 pour les Réglages) : une bande cobalt couverte du semis de losanges du
// bandeau de sourate, et des choix en carreaux presque carrés, pleins quand ils sont choisis.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StatusBar } from 'expo-status-bar';
import { C, P, POLICE_CORAN } from '../theme';
import { Fermer } from './icones';
import { OR, OR_PALE } from './Marge';

const VERRE = isLiquidGlassAvailable();
export const RAYON = 3;
export const fondBande = () => (C.sombre ? C.cobaltClair : C.cobalt);
export const encreBande = () => (C.sombre ? C.encre : '#ffffff');

/** bande d'en-tête : cobalt, semis de losanges or pâle, titre blanc, croix en verre ; passe sous la barre d'état.
 *  haut faux : feuille modale d'iOS, déjà sous la barre ; sur Android une feuille prend tout l'écran */
export function Bande({ titre, sur, ar, onFermer, children, haut = true }: { titre: string; sur?: string; ar?: string; onFermer?: () => void; children?: ReactNode; haut?: boolean }) {
  const insets = useSafeAreaInsets();
  const [t, setT] = useState({ w: 0, h: 0 });
  return (
    <View onLayout={(e) => setT({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ backgroundColor: fondBande(), paddingTop: (haut || Platform.OS === 'android' ? insets.top : 0) + 18, paddingBottom: 16, paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, overflow: 'hidden' }}>
      {(haut || Platform.OS === 'android') && <StatusBar style="light" />}
      {t.w > 0 && (
        <Svg width={t.w} height={t.h} style={{ position: 'absolute', opacity: C.sombre ? 0.5 : 0.3 }}>
          <Defs>
            <Pattern id="zellige" width={24} height={24} patternUnits="userSpaceOnUse">
              <Path d="M12 3 L21 12 L12 21 L3 12 Z" fill="none" stroke={C.sombre ? OR : OR_PALE} strokeWidth={0.9} />
            </Pattern>
          </Defs>
          <Rect width={t.w} height={t.h} fill="url(#zellige)" />
        </Svg>
      )}
      {/* filet or en bas de la bande, comme le cadre du bandeau */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: OR }} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          {!!sur && <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 13, color: C.sombre ? C.doux : '#c9d6f0' }}>{sur}</Text>}
          <Text maxFontSizeMultiplier={1.4} accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 30, lineHeight: 36, letterSpacing: -0.4, color: encreBande() }}>{titre}</Text>
        </View>
        {!!ar && <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: POLICE_CORAN, fontSize: 18, lineHeight: 34, color: C.sombre ? '#86661c' : OR_PALE }}>{ar}</Text>}
        {onFermer && (
          <Pressable onPress={onFermer} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer" style={{ marginBottom: 2 }}>
            {VERRE ? (
              <GlassView glassEffectStyle="clear" isInteractive tintColor="rgba(255,255,255,0.18)" style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}>
                <Fermer taille={18} couleur={encreBande()} />
              </GlassView>
            ) : (
              <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' }}>
                <Fermer taille={18} couleur={encreBande()} />
              </View>
            )}
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

/** titre de partie */
export function TitrePartie({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ paddingTop: 30, paddingBottom: 10 }, style]}><Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 18, color: C.encre }}>{children}</Text></View>;
}

/** un carreau : plein cobalt quand il est choisi */
export function Carreau({ titre, sous, actif, onPress, label, style, petit }: {
  titre: string; sous?: string; actif?: boolean; onPress: () => void; label?: string; style?: StyleProp<ViewStyle>; petit?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: !!actif }} accessibilityLabel={label}
      style={({ pressed }) => [{ minHeight: petit ? 40 : 46, borderRadius: RAYON, paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center', alignItems: 'center',
        backgroundColor: actif ? C.cobalt : pressed ? C.cobaltClair : C.fondDoux }, style]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: P.gras, fontSize: petit ? 14 : 15, color: actif ? (C.sombre ? C.fond : '#fff') : C.encre }}>{titre}</Text>
      {!!sous && <Text numberOfLines={1} style={{ fontFamily: P.normal, fontSize: 11.5, marginTop: 1, color: actif ? (C.sombre ? C.fond : '#dbe5f8') : C.doux }}>{sous}</Text>}
    </Pressable>
  );
}

/** rangée (ou grille, avec colonnes) de carreaux */
export function Carreaux<T extends string | number>({ choix, valeur, onChoisir, colonnes, petit }: {
  choix: { v: T; t: string; sous?: string; label?: string }[]; valeur: T | null | undefined; onChoisir: (v: T) => void; colonnes?: number; petit?: boolean;
}) {
  const largeur = colonnes ? `${(100 - (colonnes - 1) * 1.2) / colonnes}%` as const : undefined;
  return (
    <View style={{ flexDirection: 'row', flexWrap: colonnes ? 'wrap' : 'nowrap', gap: 4 }}>
      {choix.map((c) => (
        <Carreau key={String(c.v)} titre={c.t} sous={c.sous} label={c.label} petit={petit} actif={c.v === valeur} onPress={() => onChoisir(c.v)}
          style={largeur ? { width: largeur } : { flex: 1 }} />
      ))}
    </View>
  );
}

/** ligne à plat avec un interrupteur ou une valeur à droite ; filet dessous */
export function LigneB({ titre, texte, droite, onPress, derniere }: { titre: string; texte?: string; droite?: ReactNode; onPress?: () => void; derniere?: boolean }) {
  const corps = (pressed: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: derniere ? 0 : 1, borderBottomColor: C.trait, opacity: pressed ? 0.55 : 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{titre}</Text>
        {!!texte && <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 18, color: C.doux, marginTop: 3 }}>{texte}</Text>}
      </View>
      {droite}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={texte ? `${titre}, ${texte}` : titre}>{({ pressed }) => corps(pressed)}</Pressable> : corps(false);
}

/** carreau de la mosaïque : un lien, avec un texte court */
export function Tuile({ titre, texte, onPress, sombre, style, children }: { titre: string; texte?: string; onPress: () => void; sombre?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  // tuile mise en avant : encre foncée en thème clair ; en Nuit, un bleu nuit plus clair que le fond (pas un bloc blanc)
  const fondTuile = sombre ? (C.sombre ? C.cobaltClair : C.encre) : C.fondDoux;
  const encre = sombre ? (C.sombre ? C.encre : '#fff') : C.encre;
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={texte ? `${titre}, ${texte}` : titre}
      style={({ pressed }) => [{ borderRadius: RAYON, padding: 12, backgroundColor: fondTuile, opacity: pressed ? 0.8 : 1, justifyContent: 'space-between', gap: 8 }, style]}>
      <View>
        <Text maxFontSizeMultiplier={1.6} style={{ fontFamily: P.gras, fontSize: 15, lineHeight: 19, color: encre }}>{titre}</Text>
        {!!texte && <Text maxFontSizeMultiplier={1.6} style={{ fontFamily: P.normal, fontSize: 12.5, lineHeight: 17, marginTop: 4, color: sombre ? (C.sombre ? C.doux : '#c9d6f0') : C.doux }}>{texte}</Text>}
      </View>
      {children}
      <Text style={{ fontFamily: P.gras, fontSize: 16, color: sombre ? OR : C.cobalt }}>›</Text>
    </Pressable>
  );
}
