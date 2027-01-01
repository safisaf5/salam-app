// Onglet Parcours : la semaine, ce qu'on retient, les séances passées, et de quoi comprendre ce qu'on récite (histoires, règles,
// Écritures). Rien ne se règle ici : les réglages ont leur onglet.
import { NOTES } from '../../donnees/complements';
import { useATrier } from '../../lib/aTrier';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Groupe, LigneB, TitrePartie, Tuile } from '../../composants/Carreaux';
import { Vers } from '../../composants/icones';
import { EnTete, orTexte } from '../../composants/Marge';
import { Semaine } from '../../composants/Semaine';
import { Panneau } from '../../composants/Verre';
import { DESSINS } from '../../donnees/dessins';
import { RECITS } from '../../donnees/histoires';
import { serie, useAssiduite , phraseSemaine } from '../../lib/assiduite';
import { prises, useVersionCoranEnregistre } from '../../lib/coranEnregistre';
import { useSeances } from '../../lib/historique';
import { fermerEcran } from '../../lib/navigation';
import { useMaqams, useRiwaya, useTheme } from '../../lib/preferences';
import { aReviser, useRevisions } from '../../lib/revisions';
import { BARRE_ONGLETS, C, P } from '../../theme';

const SOURATES: { nom: string }[] = require('../../donnees/sourates.json');
const n = (x: number, un: string, plusieurs = `${un}s`) => `${x} ${x > 1 ? plusieurs : un}`;

export default function Parcours() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const riwaya = useRiwaya(), maqams = useMaqams();
  const attente = useATrier().filter((x) => x.riwaya === riwaya).length;   // versets réussis, mis de côté
  const s = serie(useAssiduite());
  const rev = useRevisions(), dues = aReviser().length, suivies = Object.keys(rev.cartes).length;
  const seances = useSeances();
  useVersionCoranEnregistre();
  const gardes = Object.keys(prises(riwaya)).length;
  // une histoire par jour, loin de celle de la veille
  const histoire = useMemo(() => RECITS[(Math.floor(Date.now() / 86400000) * 37) % RECITS.length], []);
  const ou = histoire.passages.slice(0, 2).map(([so, a, b]) => `${SOURATES[so - 1].nom} ${a}${b !== a ? `-${b}` : ''}`).join(', ');
  const derniere = seances[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingBottom: BARRE_ONGLETS + 36 }}>
        <EnTete titre="Parcours" ar="المَسِيرَة" onFermer={() => fermerEcran()} />
        <View style={{ paddingHorizontal: 14, paddingTop: 14, gap: 10 }}>
          <Panneau style={{ paddingVertical: 16, gap: 16 }}>
            <View>
              <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>Ma semaine</Text>
              <Text style={{ fontFamily: P.gras, fontSize: 21, lineHeight: 27, color: C.encre }}>{s.faitsSemaine ? n(s.faitsSemaine, 'jour de récitation', 'jours de récitation') : 'Commence par un verset'}</Text>
            </View>
            <Semaine s={s} />
            <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: C.doux }}>
              {phraseSemaine(s)}
              {s.jours > 1 ? ` ${s.jours} jours d’affilée.` : ''}
            </Text>
          </Panneau>

          <Groupe serre>
            <LigneB titre="Mes sourates par cœur" texte={dues ? `${n(dues, 'sourate')} à réviser aujourd’hui` : suivies ? `${n(suivies, 'sourate suivie', 'sourates suivies')}, rien à réviser aujourd’hui` : 'Récite en mode Par cœur pour commencer'} onPress={() => router.push('/carte')} droite={<Vers />} />
            <LigneB titre="Mes séances" texte={derniere ? `${n(seances.length, 'séance')}, avec ta voix et les corrections` : 'Tes récitations et tes prières, à réécouter'} onPress={() => router.push('/historique')} droite={<Vers />} />
            <LigneB titre="Mon Coran enregistré" texte={[gardes ? n(gardes, 'verset gardé', 'versets gardés') : '', attente ? `${attente} à réécouter` : ''].filter(Boolean).join(', ') || 'Ta voix, verset par verset'} onPress={() => router.push('/enregistre')} droite={<Vers />} derniere />
          </Groupe>

          <TitrePartie style={{ paddingTop: 18, paddingBottom: 2 }}>Comprendre ce que tu récites</TitrePartie>
          <Pressable onPress={() => router.push({ pathname: '/histoires', params: { recit: histoire.id } })} accessibilityRole="link" accessibilityLabel={`Histoire du jour : ${histoire.titre}`} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
            <Panneau style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 }}>
              {DESSINS[histoire.motif] && <Image source={DESSINS[histoire.motif]} style={{ width: 84, height: 84 }} resizeMode="contain" />}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>L’histoire du jour</Text>
                <Text style={{ fontFamily: P.gras, fontSize: 19, lineHeight: 24, color: C.encre, marginTop: 2 }}>{histoire.titre}</Text>
                <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux, marginTop: 3 }}>{ou}</Text>
              </View>
            </Panneau>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Tuile titre="Toutes les histoires" texte={`${RECITS.length} récits et paraboles`} onPress={() => router.push('/histoires')} style={{ flex: 1 }} />
            <Tuile titre="Les Écritures" texte="Torah, Psaumes, Évangile : ce qui se répond" onPress={() => router.push('/ecritures')} style={{ flex: 1 }} />
          </View>
          <Groupe serre>
            <LigneB titre="À savoir" texte={`${NOTES.length} notes : signes, analyses, lieux, mots, Bible`} onPress={() => router.push('/savoir')} droite={<Vers />} />
            <LigneB titre="Les règles de récitation" texte="Pauses, madd, hamza, signes du mushaf" onPress={() => router.push('/lecons')} droite={<Vers />} derniere={!maqams} />
            {maqams && <LigneB titre="Maqams (essai)" texte="Les entendre, les chanter, les reconnaître" onPress={() => router.push('/maqams')} droite={<Vers />} derniere />}
          </Groupe>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
