// Pièces communes des menus, style « verre » de la 1.3 : un en-tête de zellige avec le titre sous du verre, des panneaux unis aux
// coins ronds, des listes séparées par des filets, et un losange pour ce qui est choisi.
import { useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, PanResponder, Pressable, ScrollView, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P, POLICE_CORAN } from '../theme';
import { Fermer } from './icones';
import { Verre, Zellige } from './Verre';

// or du bandeau de sourate ; le texte or est plus foncé pour rester lisible (contraste AA sur blanc)
export const OR = '#c9a24a';
export const OR_PALE = '#e8d6a6';
export const orTexte = () => (C.sombre ? '#d9b866' : '#86661c');

/** une fenêtre sans cette liste est en portrait seulement : ouverte en paysage, elle remettait tout l'écran debout */
export const SENS: ('portrait' | 'portrait-upside-down' | 'landscape')[] = ['portrait', 'portrait-upside-down', 'landscape'];

/** rond de verre : fermer, chercher, revenir */
export function RondVerre({ onPress, label, children, taille = 48 }: { onPress: () => void; label: string; children: ReactNode; taille?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Verre rayon={taille / 2} interactif style={{ width: taille, height: taille, alignItems: 'center', justifyContent: 'center' }}>{children}</Verre>
    </Pressable>
  );
}
export const BoutonFermer = ({ onPress, label = 'Fermer' }: { onPress: () => void; label?: string }) => (
  <RondVerre onPress={onPress} label={label} taille={44}><Fermer taille={19} couleur={C.encre} /></RondVerre>
);

/** double filet or, comme le cadre du bandeau de sourate */
export function Filet({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 5, borderTopWidth: 1.5, borderTopColor: OR, borderBottomWidth: 0.7, borderBottomColor: C.sombre ? '#6b5a30' : OR_PALE }, style]} />;
}

/** en-tête de menu : la mosaïque, le titre sous une capsule de verre (son nom arabe en or à côté), et la croix */
export function EnTete({ titre, ar, onFermer, avant, apres }: { titre: string; ar?: string; onFermer?: () => void; avant?: ReactNode; apres?: ReactNode }) {
  const { width } = useWindowDimensions();
  const [h, setH] = useState(88), insets = useSafeAreaInsets();
  return (
    <View onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {/* couché, la mosaïque va jusqu'au bord de l'écran, derrière l'encoche */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -insets.left, top: 0, width, height: h }}><Zellige largeur={width} hauteur={h} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 21 }}>
        {avant}
        <Verre rayon={26} style={{ flexShrink: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 }}>
          <Text maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityRole="header" style={{ flexShrink: 1, fontFamily: P.gras, fontSize: 23, letterSpacing: -0.4, color: C.encre }}>{titre}</Text>
          {!!ar && width > 360 && <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 40, color: orTexte() }}>{ar}</Text>}
        </Verre>
        <View style={{ flex: 1 }} />
        {apres}
        {onFermer && <BoutonFermer onPress={onFermer} />}
      </View>
    </View>
  );
}

/** grande partie d'un menu : titre en gras, son nom arabe en or calé à droite */
export function Partie({ titre, ar, style }: { titre: string; ar?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', paddingTop: 26, paddingBottom: 9, paddingHorizontal: 6 }, style]}>
      <Text accessibilityRole="header" style={{ flex: 1, fontFamily: P.gras, fontSize: 19, color: C.encre }}>{titre}</Text>
      {!!ar && <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 40, color: orTexte() }}>{ar}</Text>}
    </View>
  );
}

/** petit intitulé dans une partie */
export function Intitule({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ paddingTop: 16, paddingBottom: 6 }, style]}><Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux }}>{children}</Text></View>;
}

/** repère dans une liste : ۞ Juz 2 · Al-Baqara 142, entre deux filets or ; un repère moins fort (hizb) reste discret */
export function Repere({ texte, onPress, label, fort = true }: { texte: string; onPress?: () => void; label?: string; fort?: boolean }) {
  const contenu = (pressed: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: fort ? 12 : 6, paddingBottom: fort ? 8 : 6, opacity: pressed ? 0.5 : 1 }}>
      <View style={{ width: 10, height: 1, backgroundColor: OR_PALE }} />
      <Text style={{ fontFamily: fort ? P.gras : P.normal, fontSize: fort ? 13 : 12, color: fort ? orTexte() : C.doux }}>{texte}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: fort ? OR_PALE : C.trait }} />
      {fort ? <Text allowFontScaling={false} style={{ fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 40, marginVertical: -9, color: OR }}>۞</Text>
        : <View style={{ width: 6, height: 6, marginHorizontal: 3, transform: [{ rotate: '45deg' }], borderWidth: 1, borderColor: OR }} />}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label ?? texte}>{({ pressed }) => contenu(pressed)}</Pressable> : contenu(false);
}

/** ligne de menu à plat : intitulé (et texte) à gauche, valeur ou interrupteur à droite, filet dessous */
export function Ligne({ titre, texte, valeur, droite, onPress, role, etat, derniere, couleurTitre }: {
  titre: string; texte?: string; valeur?: string; droite?: ReactNode; onPress?: () => void;
  role?: 'button' | 'link' | 'radio'; etat?: { checked?: boolean }; derniere?: boolean; couleurTitre?: string;
}) {
  const corps = (pressed: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, borderBottomWidth: derniere ? 0 : 1, borderBottomColor: C.trait, opacity: pressed ? 0.55 : 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: P.normal, fontSize: 16, color: couleurTitre ?? C.encre }}>{titre}</Text>
        {!!texte && <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux, marginTop: 3 }}>{texte}</Text>}
      </View>
      {!!valeur && <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>{valeur}</Text>}
      {droite}
    </View>
  );
  if (!onPress) return corps(false);
  return <Pressable onPress={onPress} accessibilityRole={role ?? 'button'} accessibilityState={etat}>{({ pressed }) => corps(pressed)}</Pressable>;
}

/** losange plein (choisi) ou au trait */
export function Losange({ plein, taille = 12, couleur }: { plein?: boolean; taille?: number; couleur?: string }) {
  const c = couleur ?? C.cobalt;
  return <View style={{ width: taille, height: taille, transform: [{ rotate: '45deg' }], borderWidth: 1.4, borderColor: plein ? c : C.pale, backgroundColor: plein ? c : C.fond }} />;
}

/** échelle de choix : des losanges reliés par un trait, le choisi est plein ; le texte du choisi s'affiche dessous */
export function Echelle<T extends string | number>({ choix, valeur, onChoisir }: { choix: { v: T; titre: string; texte?: string }[]; valeur: T; onChoisir: (v: T) => void }) {
  return (
    <View style={{ paddingLeft: 4 }}>
      <View style={{ position: 'absolute', left: 9.5, top: 20, bottom: 20, width: 1.2, backgroundColor: C.trait }} />
      {choix.map((n) => {
        const actif = n.v === valeur;
        return (
          <Pressable key={String(n.v)} onPress={() => onChoisir(n.v)} accessibilityRole="radio" accessibilityState={{ checked: actif }}
            style={({ pressed }) => ({ flexDirection: 'row', gap: 16, paddingVertical: 9, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ paddingTop: 4 }}><Losange plein={actif} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: actif ? P.gras : P.demi, fontSize: 16, color: actif ? C.cobalt : C.encre }}>{n.titre}</Text>
              {actif && !!n.texte && <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, marginTop: 3 }}>{n.texte}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** choix courts (onglets, minutes, heures) : des capsules dans une barre, la choisie est pleine */
export function Choix<T extends string | number>({ choix, valeur, onChoisir, role = 'radio', retour, style }: {
  choix: { v: T; t: string; label?: string }[]; valeur: T | null | undefined; onChoisir: (v: T) => void;
  role?: 'radio' | 'tab'; retour?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <View style={{ flexDirection: 'row', flexWrap: retour ? 'wrap' : 'nowrap', gap: 2, padding: 3, borderRadius: 24, backgroundColor: C.fondDoux, borderWidth: 1, borderColor: C.trait }}>
        {choix.map((c) => {
          const actif = c.v === valeur;
          return (
            <Pressable key={String(c.v)} onPress={() => onChoisir(c.v)}
              accessibilityRole={role} accessibilityState={role === 'tab' ? { selected: actif } : { checked: actif }} accessibilityLabel={c.label}
              style={({ pressed }) => ({ flexGrow: 1, flexShrink: 1, minHeight: 40, paddingHorizontal: 8, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: actif ? C.cobalt : pressed ? C.cobaltClair : 'transparent' })}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontFamily: actif ? P.gras : P.demi, fontSize: 14.5, color: actif ? (C.sombre ? C.fond : '#fff') : C.encre }}>{c.t}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** bouton d'action pleine largeur : encre (ou cobalt) plein, angles peu arrondis */
export function Action({ titre, onPress, onLongPress, couleur, disabled, contour, hauteur = 54 }: { titre: string; onPress: () => void; onLongPress?: () => void; couleur?: string; disabled?: boolean; contour?: boolean; hauteur?: number }) {
  const fond = couleur ?? C.cobalt;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => ({ minHeight: hauteur, borderRadius: hauteur / 2, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center',
        backgroundColor: contour ? 'transparent' : fond, borderWidth: contour ? 1.2 : 0, borderColor: C.trait,
        opacity: disabled ? 0.35 : pressed ? 0.8 : 1 })}>
      <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 16, color: contour ? C.encre : C.sombre ? C.fond : '#fff' }}>{titre}</Text>
    </Pressable>
  );
}

/** poignée et en-tête d'une feuille du bas : petit titre, grand titre, croix */
export function TeteFeuille({ sur, titre, onFermer, enfants, couleur }: { sur?: string; titre?: string; onFermer?: () => void; enfants?: ReactNode; couleur?: string }) {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10 }}>
      <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.pale, opacity: 0.55, marginBottom: 10 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          {!!sur && <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>{sur}</Text>}
          {!!titre && <Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 23, lineHeight: 29, color: couleur ?? C.encre, marginTop: 1 }}>{titre}</Text>}
        </View>
        {onFermer && <BoutonFermer onPress={onFermer} />}
      </View>
      {enfants}
    </View>
  );
}

/** feuille de verre posée en bas de l'écran. On la ferme par la croix, en touchant à côté, ou en la tirant vers le bas par son
 *  en-tête. Le fond qui ferme est à côté de la feuille, jamais autour : un bouton autour du texte l'empêche de défiler. */
export function Feuille({ sur, titre, couleur, onFermer, enfants, children, pied, defile = true, gap = 14, refListe, clavier, plein, hauteur, auRedimensionnement }: {
  sur?: string; titre?: string; couleur?: string; onFermer: () => void; enfants?: ReactNode; children: ReactNode; pied?: ReactNode; defile?: boolean; gap?: number;
  refListe?: React.Ref<React.ComponentRef<typeof ScrollView>>; clavier?: (feuille: ReactNode) => ReactNode;
  /** presque opaque, pour un long texte */
  plein?: boolean; hauteur?: number;
  /** la zone qui défile ou son contenu a changé de taille (clavier ouvert, note qui s'allonge) */
  auRedimensionnement?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(0)).current;
  const fermer = useRef(onFermer); fermer.current = onFermer;
  const tirer = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,   // dès que le doigt se pose : attendre qu'il bouge ne prenait jamais la main sur iPhone
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 110 || g.vy > 0.9) Animated.timing(y, { toValue: 900, duration: 180, useNativeDriver: true }).start(() => fermer.current());
      else Animated.spring(y, { toValue: 0, bounciness: 4, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
  })).current;
  const feuille = (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable style={{ flex: 1, minHeight: insets.top + 24 }} onPress={onFermer} accessibilityRole="button" accessibilityLabel="Fermer" />
      <Animated.View style={{ flexShrink: 1, marginLeft: 8 + insets.left, marginRight: 8 + insets.right, marginBottom: Math.max(8, insets.bottom - 18), transform: [{ translateY: y }] }}>
        <Verre rayon={36} teinte={plein ? C.verrePlein : C.sombre ? 'rgba(24,43,69,0.84)' : 'rgba(255,255,255,0.8)'} style={{ flexShrink: 1, ...(hauteur ? { height: hauteur } : {}) }}>
          <View {...tirer.panHandlers}><TeteFeuille sur={sur} titre={titre} couleur={couleur} onFermer={onFermer} enfants={enfants} /></View>
          {defile ? (
            <ScrollView ref={refListe} onLayout={auRedimensionnement} onContentSizeChange={auRedimensionnement} style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: pied ? 12 : 26, gap }}>{children}</ScrollView>
          ) : children}
          {pied}
        </Verre>
      </Animated.View>
    </View>
  );
  return (
    <Modal visible transparent animationType="slide" supportedOrientations={SENS} onRequestClose={onFermer}>
      {clavier ? clavier(feuille) : feuille}
    </Modal>
  );
}
