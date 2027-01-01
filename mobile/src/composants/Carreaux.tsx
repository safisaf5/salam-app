// Pièces des Réglages et des écrans de choix, style « verre » de la 1.3 : choix en capsules, lignes dans des panneaux, tuiles.
import type { ReactNode } from 'react';
import { Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { EnTete, orTexte } from './Marge';
import { Panneau } from './Verre';

export const RAYON = 16;
export const fondBande = () => (C.sombre ? C.cobaltClair : C.cobalt);
export const encreBande = () => (C.sombre ? C.encre : '#ffffff');

/** en-tête d'un écran sans SafeAreaView ; ce qu'on lui confie (avancement) se pose dessous, sur un panneau plein. Il laisse la place de
 *  l'heure : toujours sur Android ; sur iPhone seulement dans une fenêtre plein écran (haut), une feuille est déjà dessous */
export function Bande({ titre, ar, onFermer, children, haut = true }: { titre: string; ar?: string; onFermer?: () => void; children?: ReactNode; haut?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: haut || Platform.OS === 'android' ? insets.top : 0, paddingLeft: insets.left, paddingRight: insets.right }}>
      <EnTete titre={titre} ar={ar} onFermer={onFermer} />
      {children ? <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 24, padding: 16, backgroundColor: fondBande() }}>{children}</View> : null}
    </View>
  );
}

/** titre de partie */
export function TitrePartie({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ paddingTop: 28, paddingBottom: 10, paddingHorizontal: 4 }, style]}><Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 19, color: C.encre }}>{children}</Text></View>;
}

/** un carreau : plein cobalt quand il est choisi */
export function Carreau({ titre, sous, actif, onPress, label, style, petit }: {
  titre: string; sous?: string; actif?: boolean; onPress: () => void; label?: string; style?: StyleProp<ViewStyle>; petit?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: !!actif }} accessibilityLabel={label}
      style={({ pressed }) => [{ minHeight: petit ? 44 : 48, borderRadius: petit ? 22 : 24, paddingHorizontal: 5, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: actif ? C.cobalt : C.trait,
        backgroundColor: actif ? C.cobalt : pressed ? C.cobaltClair : C.fondDoux }, style]}>
      {/* Android réduit ce texte même quand il tient, et le décale vers le haut */}
      <Text numberOfLines={1} {...(Platform.OS === 'ios' ? { adjustsFontSizeToFit: true } : { maxFontSizeMultiplier: 1.25 })} style={{ fontFamily: P.gras, fontSize: petit ? 14 : 15, color: actif ? (C.sombre ? C.fond : '#fff') : C.encre }}>{titre}</Text>
      {!!sous && <Text numberOfLines={1} style={{ fontFamily: P.normal, fontSize: 13.5, marginTop: 1, color: actif ? (C.sombre ? C.fond : '#dbe5f8') : C.doux }}>{sous}</Text>}
    </Pressable>
  );
}

/** rangée (ou grille, avec colonnes) de carreaux */
export function Carreaux<T extends string | number>({ choix, valeur, onChoisir, colonnes, petit }: {
  choix: { v: T; t: string; sous?: string; label?: string }[]; valeur: T | null | undefined; onChoisir: (v: T) => void; colonnes?: number; petit?: boolean;
}) {
  // l'écart est en points, pas en pour cent : on garde de la marge, et les carreaux s'étirent pour remplir la ligne
  const largeur = colonnes ? `${Math.floor(100 / colonnes - 3)}%` as const : undefined;
  return (
    <View style={{ flexDirection: 'row', flexWrap: colonnes ? 'wrap' : 'nowrap', gap: 6 }}>
      {choix.map((c) => (
        <Carreau key={String(c.v)} titre={c.t} sous={c.sous} label={c.label} petit={petit} actif={c.v === valeur} onPress={() => onChoisir(c.v)}
          style={largeur ? { flexBasis: largeur, flexGrow: 1 } : { flex: 1 }} />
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
        {!!texte && <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux, marginTop: 3 }}>{texte}</Text>}
      </View>
      {droite}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={texte ? `${titre}, ${texte}` : titre}>{({ pressed }) => corps(pressed)}</Pressable> : corps(false);
}

/** titre, texte et contenu d'un groupe de réglages, dans un panneau */
export function Groupe({ titre, texte, children, style, serre }: { titre?: string; texte?: string; children: ReactNode; style?: StyleProp<ViewStyle>; serre?: boolean }) {
  return (
    <View style={style}>
      {!!titre && <TitrePartie>{titre}</TitrePartie>}
      <Panneau style={{ paddingVertical: serre ? 4 : 14 }}>
        {children}
        {!!texte && <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, marginTop: 10 }}>{texte}</Text>}
      </Panneau>
    </View>
  );
}

/** tuile : un lien, avec un texte court ; pleine pour celle qu'on met en avant */
export function Tuile({ titre, texte, onPress, sombre, style, children, sur }: { titre: string; texte?: string; sur?: string; onPress: () => void; sombre?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const encre = sombre ? (C.sombre ? C.fond : '#fff') : C.encre;
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={texte ? `${titre}, ${texte}` : titre} style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }, style]}>
      <Panneau style={{ flexGrow: 1, paddingHorizontal: 16, paddingVertical: 15, justifyContent: 'space-between', gap: 10, ...(sombre ? { backgroundColor: C.cobalt, borderColor: C.cobalt } : {}) }}>
        <View>
          {!!sur && <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 13.5, color: sombre ? encre : orTexte(), opacity: sombre ? 0.85 : 1, marginBottom: 3 }}>{sur}</Text>}
          <Text maxFontSizeMultiplier={1.5} style={{ fontFamily: P.gras, fontSize: 17, lineHeight: 22, color: encre }}>{titre}</Text>
          {!!texte && <Text maxFontSizeMultiplier={1.5} style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 19, marginTop: 4, color: sombre ? encre : C.doux, opacity: sombre ? 0.9 : 1 }}>{texte}</Text>}
        </View>
        {children}
      </Panneau>
    </Pressable>
  );
}
