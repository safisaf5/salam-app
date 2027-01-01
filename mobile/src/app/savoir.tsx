// « À savoir » : toutes les notes sur les versets, rangées par thème. Les mêmes notes s'ouvrent aussi depuis un verset ou une histoire.
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ASavoir } from '../composants/ASavoir';
import { Carreaux } from '../composants/Carreaux';
import { Action, EnTete } from '../composants/Marge';
import { Panneau } from '../composants/Verre';
import { NOTES, type Genre, type Note } from '../donnees/complements';
import { passageWarsh, versetWarsh } from '../donnees/warsh';
import { fermerEcran, revenirAuTexte } from '../lib/navigation';
import { allerA, useRiwaya, useTheme } from '../lib/preferences';
import { C, P } from '../theme';

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');
const THEMES: { v: string; t: string; genres: Genre[]; texte: string }[] = [
  { v: 'signes', t: 'Signes', genres: ['signe'], texte: 'Ce qui a été annoncé puis est arrivé, ce que montrent les vieux manuscrits, les comptes que tout le monde peut refaire. Chaque note dit aussi jusqu’où va l’argument.' },
  { v: 'analyses', t: 'Analyses', genres: ['analyse', 'lecture'], texte: 'Comment un passage est construit, pourquoi ce mot et pas un autre, d’après les exégètes.' },
  { v: 'recits', t: 'Récits', genres: ['histoire', 'contexte'], texte: 'Dans quelles circonstances un verset est venu, et ce qui s’est passé autour.' },
  { v: 'bible', t: 'Bible', genres: ['ecriture'], texte: 'Des versets mis en regard de la Torah, des Psaumes et de l’Évangile. La Bible est citée dans la traduction Segond de 1910.' },
  { v: 'lieux', t: 'Lieux', genres: ['lieu'], texte: 'Où cela se passe, et ce qu’on y a retrouvé.' },
  { v: 'mots', t: 'Mots', genres: ['mot', 'echo'], texte: 'Le sens d’un mot, et les versets qui se répondent.' },
];

export default function Savoir() {
  useTheme();   // le thème change sans démonter la pile : l'écran se redessine avec les nouvelles couleurs
  const riwaya = useRiwaya();
  const [theme, setTheme] = useState('signes');
  const [combien, setCombien] = useState(30);
  const t = THEMES.find((x) => x.v === theme)!;
  const notes = useMemo(() => NOTES.filter((n) => t.genres.includes(n.genre)), [t]);
  const ou = (n: Note) => { const x = riwaya === 'warsh' ? passageWarsh(n.s, n.v, n.a) : { de: n.v, a: n.a }; return `${SOURATES[n.s - 1].nom} ${x.de}${x.a > x.de ? ` à ${x.a}` : ''}`; };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondMenu }} edges={['top', 'left', 'right']}>
      <EnTete titre="À savoir" ar="فَوَائِد" onFermer={() => fermerEcran()} />
      <ScrollView key={theme} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 48, gap: 10 }}>
        <Panneau style={{ paddingHorizontal: 12, paddingVertical: 12 }}><Carreaux petit colonnes={3} valeur={theme} onChoisir={(v) => { setTheme(v); setCombien(30); }} choix={THEMES.map((x) => ({ v: x.v, t: x.t }))} /></Panneau>
        <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux, paddingHorizontal: 6, paddingVertical: 2 }}>{t.texte} {notes.length} notes.</Text>
        <Panneau style={{ paddingVertical: 6 }}>
          <ASavoir notes={notes.slice(0, combien)} ou={ou} ouvrir={(n) => { allerA(n.s, riwaya === 'warsh' ? versetWarsh(n.s, n.v) : n.v); revenirAuTexte(); }} />
        </Panneau>
        {combien < notes.length && (
          <View style={{ paddingTop: 4 }}><Action contour titre={`Voir la suite (${notes.length - combien})`} onPress={() => setCombien(combien + 40)} /></View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
