// « À l'oreille » : une phrase fredonnée, quel maqam ? On commence avec deux maqams bien différents, et d'autres s'ajoutent au fil des
// bonnes réponses. La phrase part chaque fois d'une autre note : c'est la couleur du maqam qu'il faut entendre, pas sa hauteur.
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { MAQAMS, type FicheMaqam } from '../donnees/maqams';
import { fredonnerPhrase, noterOreille, useMaqamsGardes } from '../lib/maqams';
import { arreterLecture } from '../lib/lecture';
import { Carreaux } from './Carreaux';
import { Action, orTexte } from './Marge';
import { Echelle } from './Melodie';

// du plus facile à distinguer au plus difficile
const ORDRE = ['Hijaz', 'Ajam', 'Saba', 'Rast', 'Bayat', 'Nahawand', 'Seka', 'Kurd'];
const auSort = <T,>(v: T[]) => v[Math.floor(Math.random() * v.length)];
interface Question { m: FicheMaqam; phrase: number; decalage: number; choix: FicheMaqam[] }
const tirer = (combien: number, avant?: Question): Question => {
  const choix = MAQAMS.filter((m) => ORDRE.slice(0, combien).includes(m.id)), autres = choix.length > 2 ? choix.filter((m) => m !== avant?.m) : choix;
  const m = auSort(autres);
  return { m, phrase: Math.floor(Math.random() * m.phrases.length), decalage: Math.floor(Math.random() * 7) - 3, choix };
};

export function MaqamOreille() {
  const g = useMaqamsGardes();
  const [combien, setCombien] = useState(2);
  const [q, setQ] = useState<Question>(() => tirer(2));
  const [reponse, setReponse] = useState<string | null>(null);
  const [serie, setSerie] = useState(0);
  const depart = useRef(false);
  const [parti, setParti] = useState(false);
  useEffect(() => () => arreterLecture(), []);
  const jouer = (x: Question, m = x.m) => { depart.current = true; setParti(true); fredonnerPhrase(m, m.phrases[Math.min(x.phrase, m.phrases.length - 1)], 'Quel maqam ?', x.decalage).catch(() => {}); };
  const regler = (n: number) => { const x = tirer(n); setCombien(n); setQ(x); setReponse(null); setSerie(0); setParti(false); arreterLecture(); };
  const repondre = (id: string) => {
    if (reponse) return;
    const juste = id === q.m.id, s = juste ? serie + 1 : 0;
    setReponse(id); setSerie(s); noterOreille(q.m.id, juste, s);
  };
  const suivante = () => {
    const n = serie >= 5 && combien < 8 ? combien + (combien < 4 ? 1 : 2) : combien;   // cinq de suite : un ou deux maqams de plus
    if (n !== combien) { setCombien(n); setSerie(0); }
    const x = tirer(n, q); setQ(x); setReponse(null); jouer(x);
  };
  const dit = MAQAMS.find((m) => m.id === reponse);
  const bilan = MAQAMS.filter((m) => (g.oreille[m.id]?.[1] ?? 0) >= 3);
  return (
    <View style={{ gap: 14, paddingTop: 14 }}>
      <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>
        Écoute la phrase et trouve son maqam. Après cinq bonnes réponses de suite, d’autres maqams s’ajoutent.
      </Text>
      <Carreaux petit valeur={combien} onChoisir={regler} choix={[2, 3, 4, 6, 8].map((n) => ({ v: n, t: `${n}`, label: `Choisir entre ${n} maqams` }))} />
      <Action titre={parti ? 'Réécouter' : 'Écouter la phrase'} couleur={C.cobalt} onPress={() => jouer(q)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {q.choix.map((m) => {
          const bon = !!reponse && m.id === q.m.id, faux = reponse === m.id && !bon;
          return (
            <Pressable key={m.id} disabled={!parti || !!reponse} onPress={() => repondre(m.id)} accessibilityRole="button"
              style={({ pressed }) => ({ width: '48.8%', minHeight: 54, borderRadius: 27, borderWidth: 1, borderColor: bon ? C.cobalt : faux ? C.faute : C.trait, alignItems: 'center', justifyContent: 'center', paddingVertical: 6,
                backgroundColor: bon ? C.cobalt : faux ? C.fauteFond : pressed ? C.cobaltClair : C.fondDoux, opacity: !parti || (reponse && !bon && !faux) ? 0.45 : 1 })}>
              <Text style={{ fontFamily: P.gras, fontSize: 16, color: bon ? (C.sombre ? C.fond : '#fff') : faux ? C.fauteTexte : C.encre }}>{m.nom}</Text>
            </Pressable>
          );
        })}
      </View>
      {reponse && (
        <View style={{ gap: 12 }}>
          <Text style={{ fontFamily: P.gras, fontSize: 17, color: reponse === q.m.id ? C.cobalt : C.fauteTexte }}>
            {reponse === q.m.id ? `Oui, ${q.m.nom}.${serie > 1 ? ` ${serie} de suite.` : ''}` : `Non, c’était ${q.m.nom}.`}
          </Text>
          <Echelle m={q.m} />
          <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte }}>{q.m.oreille}</Text>
          {dit && dit.id !== q.m.id && (
            <Action contour hauteur={46} titre={`Écouter le ${dit.nom} pour comparer`} onPress={() => jouer(q, dit)} />
          )}
          <Action titre="Suivante" onPress={suivante} />
        </View>
      )}
      {bilan.length > 0 && (
        <View style={{ gap: 4, paddingTop: 8 }}>
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: orTexte() }}>Tes réponses</Text>
          {bilan.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', paddingVertical: 4 }}>
              <Text style={{ flex: 1, fontFamily: P.normal, fontSize: 15, color: C.encre }}>{m.nom}</Text>
              <Text style={{ fontFamily: P.normal, fontSize: 15, color: C.doux, fontVariant: ['tabular-nums'] }}>{g.oreille[m.id][0]} justes sur {g.oreille[m.id][1]}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
