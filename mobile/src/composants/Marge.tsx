// « Marge de mushaf » (piste A, choisie le 18.12.2026) : les pièces communes des menus. Les menus empruntent la marge
// d'un mushaf imprimé : un double filet or sous le titre (le même or que le bandeau de sourate), des repères ۞ pour les
// juz, des listes à plat séparées par des filets, et un losange cobalt pour ce qui est choisi. Pas de cartes.
import type { ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { C, P, POLICE_CORAN } from '../theme';
import { Fermer } from './icones';

const VERRE = isLiquidGlassAvailable();
// or du bandeau de sourate ; le texte or est plus foncé pour rester lisible (contraste AA sur blanc)
export const OR = '#c9a24a';
export const OR_PALE = '#e8d6a6';
export const orTexte = () => (C.sombre ? '#d9b866' : '#86661c');

/** une fenêtre sans cette liste est en portrait seulement : ouverte en paysage, elle remettait tout l'écran debout */
export const SENS: ('portrait' | 'portrait-upside-down' | 'landscape')[] = ['portrait', 'portrait-upside-down', 'landscape'];

/** rond de fermeture flottant, en verre comme la barre du bas (iOS 26), sinon un rond plein discret. Le verre suit le
 *  thème de l'app : sans ça, avec le téléphone en mode sombre et l'app en clair, il devenait noir et la croix disparaissait */
export function BoutonFermer({ onPress, label = 'Fermer' }: { onPress: () => void; label?: string }) {
  const croix = <Fermer taille={18} couleur={C.encre} />;
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={label}>
      {VERRE ? (
        <GlassView glassEffectStyle="regular" isInteractive colorScheme={C.sombre ? 'dark' : 'light'} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}>{croix}</GlassView>
      ) : (
        <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fondDoux }}>{croix}</View>
      )}
    </Pressable>
  );
}

/** double filet or, comme le cadre du bandeau de sourate */
export function Filet({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 5, borderTopWidth: 1.5, borderTopColor: OR, borderBottomWidth: 0.7, borderBottomColor: C.sombre ? '#6b5a30' : OR_PALE }, style]} />;
}

/** en-tête de menu : le nom arabe en or au-dessus, le titre, la croix en verre, puis le double filet */
export function EnTete({ titre, ar, onFermer, avant, apres }: { titre: string; ar?: string; onFermer?: () => void; avant?: ReactNode; apres?: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        {avant}
        <View style={{ flex: 1 }}>
          {!!ar && <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 30, color: orTexte(), textAlign: 'left' }}>{ar}</Text>}
          <Text maxFontSizeMultiplier={1.4} accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 30, lineHeight: 36, letterSpacing: -0.4, color: C.encre }}>{titre}</Text>
        </View>
        {apres}
        {onFermer && <View style={{ marginBottom: 2 }}><BoutonFermer onPress={onFermer} /></View>}
      </View>
      <Filet style={{ marginTop: 12 }} />
    </View>
  );
}

/** grande partie d'un menu : titre en gras, son nom arabe en or calé à droite */
export function Partie({ titre, ar, style }: { titre: string; ar?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', paddingTop: 28, paddingBottom: 4 }, style]}>
      <Text accessibilityRole="header" style={{ flex: 1, fontFamily: P.gras, fontSize: 19, color: C.encre }}>{titre}</Text>
      {!!ar && <Text style={{ fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 28, color: orTexte() }}>{ar}</Text>}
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
      {fort ? <Text style={{ fontFamily: POLICE_CORAN, fontSize: 16, lineHeight: 22, color: OR }}>۞</Text>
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
        {!!texte && <Text style={{ fontFamily: P.normal, fontSize: 13, lineHeight: 18, color: C.doux, marginTop: 3 }}>{texte}</Text>}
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

/** choix courts posés en texte (onglets, minutes, heures, imams) : le choisi est en encre, un losange cobalt dessous */
export function Choix<T extends string | number>({ choix, valeur, onChoisir, role = 'radio', retour, style }: {
  choix: { v: T; t: string; label?: string }[]; valeur: T | null | undefined; onChoisir: (v: T) => void;
  role?: 'radio' | 'tab'; retour?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: retour ? 'wrap' : 'nowrap', columnGap: 22, rowGap: 6 }, style]}>
      {choix.map((c) => {
        const actif = c.v === valeur;
        return (
          <Pressable key={String(c.v)} onPress={() => onChoisir(c.v)} hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
            accessibilityRole={role} accessibilityState={role === 'tab' ? { selected: actif } : { checked: actif }} accessibilityLabel={c.label}
            style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: actif ? P.gras : P.demi, fontSize: 15, color: actif ? C.encre : C.pale }}>{c.t}</Text>
            <View style={{ marginTop: 6, width: 7, height: 7, transform: [{ rotate: '45deg' }], backgroundColor: actif ? C.cobalt : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** bouton d'action pleine largeur : encre (ou cobalt) plein, angles peu arrondis */
export function Action({ titre, onPress, onLongPress, couleur, disabled, contour, hauteur = 52 }: { titre: string; onPress: () => void; onLongPress?: () => void; couleur?: string; disabled?: boolean; contour?: boolean; hauteur?: number }) {
  const fond = couleur ?? C.encre;
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => ({ height: hauteur, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
        backgroundColor: contour ? 'transparent' : fond, borderWidth: contour ? 1.2 : 0, borderColor: C.trait,
        opacity: disabled ? 0.35 : pressed ? 0.8 : 1 })}>
      <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 16, color: contour ? C.doux : C.sombre ? C.fond : '#fff' }}>{titre}</Text>
    </Pressable>
  );
}

/** poignée et en-tête d'une feuille du bas : petit titre gris, grand titre, croix ; double filet dessous */
export function TeteFeuille({ sur, titre, onFermer, enfants }: { sur?: string; titre?: string; onFermer?: () => void; enfants?: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 22, paddingTop: 10 }}>
      <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: C.trait, marginBottom: 12 }} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1 }}>
          {!!sur && <Text style={{ fontFamily: P.demi, fontSize: 13, color: orTexte() }}>{sur}</Text>}
          {!!titre && <Text style={{ fontFamily: P.gras, fontSize: 22, color: C.encre, marginTop: 2 }}>{titre}</Text>}
        </View>
        {onFermer && <BoutonFermer onPress={onFermer} />}
      </View>
      {enfants}
      <Filet style={{ marginTop: 12 }} />
    </View>
  );
}
