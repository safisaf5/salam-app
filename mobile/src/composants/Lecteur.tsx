// Lecteur affiché dès qu'un son joue (imam, ta récitation, un mot) : ce qui joue, où on en est, et une pause bien visible.
// Pendant le chargement, la barre avance en attente ; toucher la barre déplace la lecture.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { C, P } from '../theme';
import { arreterLecture, basculerPause, chercherLecture, useLecture } from '../lib/lecture';

const VERRE = isLiquidGlassAvailable();
const temps = (x: number) => `${Math.floor(Math.max(0, x) / 60)}:${String(Math.floor(Math.max(0, x) % 60)).padStart(2, '0')}`;

const surCobalt = () => (C.sombre ? C.fond : '#fff');
const IconePause = () => <Svg width={18} height={18} viewBox="0 0 24 24"><Rect x="6" y="5" width="4" height="14" rx="1.2" fill={surCobalt()} /><Rect x="14" y="5" width="4" height="14" rx="1.2" fill={surCobalt()} /></Svg>;
const IconeLecture = () => <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M8 5l11 7-11 7z" fill={surCobalt()} /></Svg>;
const IconeStop = () => <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M6 6l12 12M18 6L6 18" stroke={C.doux} strokeWidth={2.4} strokeLinecap="round" /></Svg>;

/** bas : distance au bord du bas de l'écran (au-dessus d'une barre d'outils, par exemple) */
export function LecteurFlottant({ bas = 24, enLigne = false }: { bas?: number; enLigne?: boolean }) {
  const l = useLecture();
  const [largeur, setLargeur] = useState(1);
  const attente = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!l.charge) return;
    const a = Animated.loop(Animated.timing(attente, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }));
    a.start();
    return () => { a.stop(); attente.setValue(0); };
  }, [l.charge]);
  if (!l.actif) return null;

  const total = Math.max(0.1, l.fin - l.debut);
  const ecoule = Math.min(total, Math.max(0, l.position - l.debut));
  const part = l.charge ? 0 : ecoule / total;
  const titre = l.titre || (l.suivi ? `Verset ${l.suivi.s}:${l.suivi.v}` : 'Lecture');

  const contenu = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 8, paddingRight: 6, paddingVertical: 8 }}>
      <Pressable onPress={basculerPause} disabled={l.charge} hitSlop={6} accessibilityRole="button"
        accessibilityLabel={l.charge ? 'Chargement du son' : l.pause ? 'Reprendre la lecture' : 'Mettre en pause'}
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center' }}>
        {l.charge ? <ActivityIndicator color={surCobalt()} /> : l.pause ? <IconeLecture /> : <IconePause />}
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: P.demi, fontSize: 14, color: C.encre }}>
            {l.charge ? 'Chargement…' : l.pause ? `En pause · ${titre}` : titre}
          </Text>
          {!l.charge && <Text style={{ fontFamily: P.normal, fontSize: 12, color: C.doux, fontVariant: ['tabular-nums'] }}>{temps(ecoule)} / {temps(total)}</Text>}
        </View>
        <Pressable onLayout={(e) => setLargeur(e.nativeEvent.layout.width || 1)} hitSlop={{ top: 12, bottom: 12 }}
          onPress={(e) => !l.charge && chercherLecture(l.debut + (e.nativeEvent.locationX / largeur) * total)}
          accessibilityRole="adjustable" accessibilityLabel="Position de lecture" accessibilityValue={{ min: 0, max: Math.round(total), now: Math.round(ecoule) }}
          style={{ height: 5, borderRadius: 3, backgroundColor: C.trait, overflow: 'hidden' }}>
          {l.charge
            ? <Animated.View style={{ width: '35%', height: 5, borderRadius: 3, backgroundColor: C.cobalt, opacity: 0.6,
                transform: [{ translateX: attente.interpolate({ inputRange: [0, 1], outputRange: [-0.4 * largeur, largeur] }) }] }} />
            : <View style={{ width: `${part * 100}%`, height: 5, borderRadius: 3, backgroundColor: C.cobalt }} />}
        </Pressable>
      </View>
      <Pressable onPress={arreterLecture} hitSlop={8} accessibilityRole="button" accessibilityLabel="Arrêter la lecture"
        style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <IconeStop />
      </Pressable>
    </View>
  );

  return (
    <View pointerEvents="box-none" style={enLigne ? { marginHorizontal: 12 } : { position: 'absolute', left: 12, right: 12, bottom: bas, zIndex: 20 }}>
      {VERRE
        ? <GlassView glassEffectStyle="regular" isInteractive colorScheme={C.sombre ? 'dark' : 'light'} style={{ borderRadius: 30, overflow: 'hidden' }}>{contenu}</GlassView>
        : <View style={{ borderRadius: 30, backgroundColor: C.fond, borderWidth: 1, borderColor: C.trait,
            shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>{contenu}</View>}
    </View>
  );
}
