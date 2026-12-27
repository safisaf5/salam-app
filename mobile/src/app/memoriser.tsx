// Mémoriser : ce qui aide à retenir la sourate ouverte (la façon qui lui va, puis ce qu'on trouve dans son texte), et des méthodes.
// Les premières lettres sont une aide parmi d'autres : on y va depuis un conseil ou une méthode.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, P } from '../theme';
import { EnTete, Choix } from '../composants/Marge';
import { MemoLettres } from '../composants/MemoLettres';
import { MemoMethodes } from '../composants/MemoMethodes';
import { MemoSourate } from '../composants/MemoSourate';
import type { Coran } from '../moteur/coran';
import { plan as faire } from '../moteur/memoriser';
import { ouvrirExercice } from '../lib/exercices';
import { fermerEcran } from '../lib/navigation';
import { allerA, choisirSourate, useRiwaya, useSourate, useTheme } from '../lib/preferences';
import { texteDuCoran } from '../lib/ressources';

const SOURATES: { n: number; nom: string; ar: string }[] = require('../donnees/sourates.json');
type Onglet = 'sourate' | 'lettres' | 'methodes';

export default function Memoriser() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const p = useLocalSearchParams<{ onglet?: Onglet }>();
  const [onglet, setOnglet] = useState<Onglet>(p.onglet ?? 'sourate');
  const ouverte = useSourate(), riwaya = useRiwaya();
  const [s, setS] = useState(ouverte);
  const [coran, setCoran] = useState<Coran | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    let la = true;
    texteDuCoran(riwaya).then((c) => { if (la) setCoran(c); }, () => { if (la) setErreur(true); });
    return () => { la = false; };
  }, [riwaya]);
  const plan = useMemo(() => (coran ? faire(coran, s) : null), [coran, s]);
  const liste = useRef<ScrollViewInstance>(null);
  useEffect(() => { liste.current?.scrollTo({ y: 0, animated: false }); }, [s, onglet]);

  const lire = () => { if (router.canDismiss()) router.dismissAll(); else fermerEcran(); };
  const ouvrir = (so: number, v: number) => { allerA(so, v); lire(); };
  const exercice = (e: 'menu' | 'premiers') => { ouvrirExercice(e, s, choisirSourate); lire(); };
  const essayer = (ou: 'exercices' | 'lettres' | 'sourate' | 'carte') => {
    if (ou === 'exercices') exercice('menu'); else if (ou === 'carte') router.push('/carte'); else setOnglet(ou);
  };
  const fleche = (sens: 1 | -1) => {
    const n = s + sens, ok = n >= 1 && n <= 114;
    return (
      <Pressable onPress={() => ok && setS(n)} disabled={!ok} hitSlop={12} accessibilityRole="button" accessibilityLabel={sens > 0 ? 'Sourate suivante' : 'Sourate précédente'} style={{ paddingHorizontal: 10, opacity: ok ? 1 : 0.25 }}>
        <Text style={{ fontFamily: P.gras, fontSize: 22, color: C.cobalt }}>{sens > 0 ? '›' : '‹'}</Text>
      </Pressable>
    );
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['top', 'left', 'right']}>
      <EnTete titre="Mémoriser" ar="طُرُق الحِفْظ" onFermer={() => fermerEcran()} />
      <Choix<Onglet> role="tab" style={{ paddingHorizontal: 20, paddingTop: 8 }} valeur={onglet} onChoisir={setOnglet}
        choix={[{ v: 'sourate', t: 'La sourate' }, { v: 'methodes', t: 'Méthodes' }, ...(onglet === 'lettres' ? [{ v: 'lettres' as const, t: 'Premières lettres' }] : [])]} />
      {onglet !== 'methodes' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 6, paddingVertical: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.trait }}>
          {fleche(-1)}
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: P.gras, fontSize: 17, color: C.encre }}>{s}. {SOURATES[s - 1].nom}</Text>
            {plan && <Text style={{ fontFamily: P.normal, fontSize: 13, color: C.doux }}>{plan.n} versets</Text>}
          </View>
          {fleche(1)}
        </View>
      )}
      <ScrollView ref={liste} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}>
        {onglet === 'methodes' ? <MemoMethodes essayer={essayer} />
          : erreur ? <Text style={{ fontFamily: P.normal, fontSize: 15, color: C.doux, paddingTop: 24 }}>Le texte n’a pas pu être ouvert. Ferme cet écran et réessaie.</Text>
          : !coran || !plan ? <ActivityIndicator color={C.cobalt} style={{ marginTop: 40 }} />
          : onglet === 'sourate' ? <MemoSourate key={s} coran={coran} plan={plan} riwaya={riwaya} ouvrir={ouvrir} essayer={essayer} />
          : <MemoLettres key={s} coran={coran} plan={plan} riwaya={riwaya} ouvrir={ouvrir} reciter={() => exercice('premiers')} />}
      </ScrollView>
    </SafeAreaView>
  );
}
