// Premier lancement : trois écrans courts (docs/memorization-research.md). La lecture (Hafs ou Warsh), ce qu'on vient
// chercher, puis le moment de la journée accroché à une prière : un plan « quand X, je fais Y » tient bien mieux qu'une
// bonne résolution (Gollwitzer et Sheeran 2006). On finit par Al-Fatiha, pour réussir quelque chose dès la première minute.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Verre, Zellige } from '../composants/Verre';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { choisirLectureAuto, choisirRiwaya, choisirSourate, useRiwaya, type Riwaya, useTheme } from '../lib/preferences';
import { AVIS, AVIS_AR } from '../donnees/credits';
import { ANCRES, activerRappelHabitude, changerHabitude, useHabitude, type Ancre, type Objectif } from '../lib/habitude';

const OBJECTIFS: { v: Objectif; titre: string; texte: string }[] = [
  { v: 'apprendre', titre: 'Apprendre par cœur', texte: 'Écouter, répéter, puis réciter texte caché. L’app te fait réviser au bon moment.' },
  { v: 'reciter', titre: 'Mieux réciter', texte: 'Lire à voix haute avec le texte : l’app relève les fautes et le tajwid.' },
  { v: 'reviser', titre: 'Réviser ce que je connais', texte: 'Réciter par cœur les sourates que tu sais déjà, pour ne pas les perdre.' },
];
const MINUTES = [5, 10, 15, 20];

function Choix({ actif, titre, texte, onPress }: { actif: boolean; titre: string; texte?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: actif }}
      style={{ borderRadius: 24, borderWidth: actif ? 2 : 1, borderColor: actif ? C.cobalt : C.trait, backgroundColor: actif ? C.cobaltClair : C.panneau, padding: actif ? 17 : 18, gap: 4 }}>
      <Text style={{ fontFamily: P.demi, fontSize: 16, color: actif ? C.cobalt : C.encre }}>{titre}</Text>
      {texte ? <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>{texte}</Text> : null}
    </Pressable>
  );
}

export default function Accueil() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const [etape, setEtape] = useState(0);
  const { width } = useWindowDimensions(), insets = useSafeAreaInsets();
  const riwaya = useRiwaya();
  const h = useHabitude();
  const [inconnue, setInconnue] = useState(false);
  const finir = (ouvrirFatiha: boolean) => {
    changerHabitude({ accueilFait: true });
    if (ouvrirFatiha) choisirSourate(1);
    // ouvert par un lien, l'accueil peut être seul dans la pile : back() ne ferait rien
    if (router.canDismiss()) router.dismissAll(); else if (router.canGoBack()) router.back(); else router.replace('/');
  };
  const ancre = h.ancre ?? 'fajr';

  const ecrans = [
    <>
      <Text style={{ fontFamily: P.gras, fontSize: 30, color: C.encre }}>Salam</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 16, lineHeight: 23, color: C.texte }}>
        Tu récites à voix haute, l’app t’écoute sur le téléphone et te montre mot à mot ce qui est juste et ce qui est à reprendre. Ta voix reste sur ton téléphone.
      </Text>
      <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, marginTop: 12 }}>À savoir</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>{AVIS}</Text>
      <Text style={{ fontSize: 16, lineHeight: 26, color: C.texte, writingDirection: 'rtl', textAlign: 'right' }}>{AVIS_AR}</Text>
      <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, marginTop: 12 }}>Ta lecture</Text>
      {([['hafs', 'Hafs ‘an ‘Asim', 'La plus répandue (Orient, Asie, Europe).'], ['warsh', 'Warsh ‘an Nafi‘', 'Lue surtout au Maghreb et en Afrique de l’Ouest.']] as [Riwaya, string, string][]).map(([v, t, x]) => (
        <Choix key={v} actif={!inconnue && riwaya === v} titre={t} texte={x} onPress={() => { setInconnue(false); choisirRiwaya(v); }} />
      ))}
      <Choix actif={inconnue} titre="Je ne sais pas" texte="L’app la reconnaîtra toute seule dès tes premiers versets." onPress={() => { setInconnue(true); choisirRiwaya('hafs'); choisirLectureAuto(true); }} />
    </>,
    <>
      <Text style={{ fontFamily: P.gras, fontSize: 26, color: C.encre }}>Tu viens surtout pour…</Text>
      {OBJECTIFS.map((o) => <Choix key={o.v} actif={h.objectif === o.v} titre={o.titre} texte={o.texte}
        onPress={() => { const a = ANCRES.find((x) => x.v === (o.v === 'apprendre' ? 'isha' : 'fajr'))!; changerHabitude({ objectif: o.v, ancre: a.v, heure: a.heure }); }} />)}
    </>,
    <>
      <Text style={{ fontFamily: P.gras, fontSize: 26, color: C.encre }}>Ton moment</Text>
      <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.doux }}>
        Un moment fixe, accroché à une prière, devient vite une habitude. Peu chaque jour vaut mieux que beaucoup une fois par semaine.
        {h.objectif === 'apprendre' ? ' Pour apprendre, le soir est idéal : tu révises le passage le lendemain matin, le sommeil aide à le fixer.' : ''}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ANCRES.map((a) => {
          const actif = ancre === a.v;
          return (
            <Pressable key={a.v} onPress={() => changerHabitude({ ancre: a.v as Ancre, heure: a.heure })} accessibilityRole="radio" accessibilityState={{ checked: actif }}
              style={{ paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1.5, borderColor: actif ? C.cobalt : C.trait, backgroundColor: actif ? C.cobaltClair : C.panneau }}>
              <Text style={{ fontFamily: P.demi, fontSize: 15, color: actif ? C.cobalt : C.encre }}>{a.nom}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, marginTop: 8 }}>Combien de minutes</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {MINUTES.map((m) => {
          const actif = (h.minutes ?? 5) === m;
          return (
            <Pressable key={m} onPress={() => changerHabitude({ minutes: m })} accessibilityRole="radio" accessibilityState={{ checked: actif }}
              style={{ flex: 1, minHeight: 46, justifyContent: 'center', borderRadius: 23, alignItems: 'center', borderWidth: 1.5, borderColor: actif ? C.cobalt : C.trait, backgroundColor: actif ? C.cobaltClair : C.panneau }}>
              <Text style={{ fontFamily: P.demi, fontSize: 15, color: actif ? C.cobalt : C.encre }}>{m} min</Text>
            </Pressable>
          );
        })}
      </View>
      <Choix actif={!!h.rappel} titre={h.rappel ? '✓ Me le rappeler chaque jour' : 'Me le rappeler chaque jour'}
        texte={`Une notification vers ${ANCRES.find((a) => a.v === ancre)!.heure} h. L’heure se change dans les réglages.`}
        onPress={async () => { if (!h.ancre) changerHabitude({ ancre, heure: ANCRES.find((a) => a.v === ancre)!.heure }); if (!(await activerRappelHabitude(!h.rappel))) Alert.alert('Notifications refusées', 'Autorise-les dans Réglages › Salam › Notifications.'); }} />
      <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte, marginTop: 8 }}>
        Pour commencer : Al-Fatiha. Pose le téléphone à 30 cm, touche le micro en bas et récite d’une voix normale. Les mots justes changent de couleur, les fautes passent en rouge.
      </Text>
    </>,
  ];
  const derniere = etape === ecrans.length - 1;
  const peutContinuer = etape !== 1 || !!h.objectif;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }}>
      <Zellige largeur={width} hauteur={insets.top + 62} voile={insets.top + 8} />
      <Verre rayon={22} style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginTop: 2, marginBottom: 16, minHeight: 44, paddingHorizontal: 18, gap: 6 }}>
        {ecrans.map((_, i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= etape ? C.cobalt : C.trait }} />)}
        <Pressable onPress={() => finir(false)} hitSlop={10} style={{ marginLeft: 10 }} accessibilityRole="button">
          <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 15, color: C.encre }}>Passer</Text>
        </Pressable>
      </Verre>
      <ScrollView key={etape} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20, gap: 12 }}>{ecrans[etape]}</ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, padding: 20 }}>
        {etape > 0 && (
          <Pressable onPress={() => setEtape(etape - 1)} accessibilityRole="button"
            style={{ height: 54, paddingHorizontal: 24, borderRadius: 27, borderWidth: 1.5, borderColor: C.trait, justifyContent: 'center' }}>
            <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>Retour</Text>
          </Pressable>
        )}
        <Pressable disabled={!peutContinuer} onPress={() => (derniere ? finir(true) : setEtape(etape + 1))} accessibilityRole="button"
          style={{ flex: 1, height: 54, borderRadius: 27, backgroundColor: C.cobalt, alignItems: 'center', justifyContent: 'center', opacity: peutContinuer ? 1 : 0.4 }}>
          <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 16, color: C.sombre ? C.fond : '#fff' }}>{derniere ? 'Réciter Al-Fatiha' : 'Continuer'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
