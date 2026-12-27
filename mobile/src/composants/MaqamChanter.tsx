// « Répète après moi » : l'app fredonne une phrase, on la rechante, et chaque note dit si elle est à sa place. Les fautes de mélodie
// n'existent pas dans le Coran : ici on travaille l'oreille, sur « aaa », sans les mots.
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, P } from '../theme';
import { centsDe, type FicheMaqam } from '../donnees/maqams';
import { comparerChant, JUSTE, type Chant } from '../moteur/chant';
import { hauteurVive, sansSautsOctave, SuiviMelodie } from '../moteur/melodie';
import { useEnregistreur } from '../lib/enregistreur';
import { SERVEUR_ESSAI } from '../lib/essai';
import { fredonnerPhrase, notesDe } from '../lib/maqams';
import { arreterLecture } from '../lib/lecture';
import { Action, OR } from './Marge';

const mot = (c: number | null) => (c === null ? 'restée muette' : Math.abs(c) <= JUSTE ? 'juste' : Math.abs(c) > 130 ? 'remplacée par une autre' : c > 0 ? 'trop haute' : 'trop basse');

export function MaqamChanter({ m }: { m: FicheMaqam }) {
  const [quelle, setQuelle] = useState(0);
  const [chant, setChant] = useState<Chant | null>(null);
  const [message, setMessage] = useState('');
  const phrase = m.phrases[quelle], notes = phrase.filter((n) => n !== null);
  const suivi = useRef(new SuiviMelodie()), silence = useRef(0), voix = useRef(0);
  const enr = useEnregistreur(() => {
    const r = comparerChant(sansSautsOctave(suivi.current.finir().h), notesDe(m, phrase));
    setChant(r); setMessage(r ? '' : 'Je n’ai pas assez entendu ta voix. Rapproche-toi du téléphone et rechante la phrase en entier.');
  }, 25, (x) => {
    const s = suivi.current, avant = s.brut.length;
    s.ajouter(x);
    for (let i = avant; i < s.brut.length; i++) { if (s.brut[i] > 0) { voix.current++; silence.current = 0; } else silence.current++; }
    // la phrase est chantée et la voix s'est tue une seconde et demie : on s'arrête sans attendre un geste
    if (voix.current > 60 && silence.current > 75) arreter.current();
  });
  const arreter = useRef(enr.arreter); arreter.current = enr.arreter;
  useEffect(() => () => arreterLecture(), []);
  const pret = () => { suivi.current = new SuiviMelodie(); silence.current = 0; voix.current = 0; setChant(null); setMessage(''); };
  const ecoute = enr.etat === 'ecoute', vive = ecoute ? hauteurVive(suivi.current) : 0;

  const cents = notes.map((n) => centsDe(m, n[0])), bas = Math.min(...cents) - 120, haut = Math.max(...cents) + 120, H = 120;
  const temps = notes.reduce((s, n) => s + n[1], 0);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {m.phrases.map((_, i) => (
          <Pressable key={i} onPress={() => { setQuelle(i); pret(); }} disabled={ecoute} accessibilityRole="radio" accessibilityState={{ checked: quelle === i }}
            style={{ flex: 1, minHeight: 40, borderRadius: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: quelle === i ? C.cobalt : C.fondDoux }}>
            <Text style={{ fontFamily: P.gras, fontSize: 14, color: quelle === i ? (C.sombre ? C.fond : '#fff') : C.encre }}>Phrase {i + 1}</Text>
          </Pressable>
        ))}
      </View>
      {/* la phrase : une barre par note, à sa hauteur ; la couleur dit si elle a été chantée juste */}
      <View style={{ height: H, flexDirection: 'row', backgroundColor: C.fondDoux, borderRadius: 3, paddingHorizontal: 8 }} accessible accessibilityLabel={`Phrase de ${notes.length} notes`}>
        {notes.map((n, i) => {
          const c = chant?.notes[i], y = H - ((cents[i] - bas) / (haut - bas)) * H, ok = c && c.cents !== null && Math.abs(c.cents) <= JUSTE;
          return (
            <View key={i} style={{ width: `${(n[1] / temps) * 100}%`, height: H }}>
              <View style={{ position: 'absolute', left: 2, right: 2, top: y - 5, height: 10, borderRadius: 5, backgroundColor: !chant ? (n[0] === 1 ? OR : C.cobalt) : ok ? C.cobalt : C.trait }} />
              {chant && !ok && c && c.cents !== null && (
                <View style={{ position: 'absolute', left: 4, right: 4, top: Math.max(0, Math.min(H - 6, H - ((cents[i] + c.cents - bas) / (haut - bas)) * H - 3)), height: 6, borderRadius: 3, backgroundColor: C.conseil }} />
              )}
            </View>
          );
        })}
      </View>
      {chant && (
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: P.gras, fontSize: 17, color: C.encre }}>{chant.justes === notes.length ? 'Toutes les notes sont à leur place.' : `${chant.justes} note${chant.justes > 1 ? 's' : ''} sur ${notes.length} à leur place`}</Text>
          {chant.justes < notes.length && (
            <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.doux }}>
              {chant.notes.map((c, i) => ({ c, i })).filter(({ c }) => mot(c.cents) !== 'juste').map(({ c, i }) => `La ${i === 0 ? '1re' : `${i + 1}e`} est ${mot(c.cents)}.`).join(' ')} En jaune, ce que tu as chanté.
            </Text>
          )}
        </View>
      )}
      {!!message && <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 20, color: C.conseilTexte }}>{message}</Text>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Action contour titre="Écouter" disabled={ecoute} onPress={() => { fredonnerPhrase(m, phrase, `${m.nom}, phrase ${quelle + 1}`).catch(() => {}); }} /></View>
        <View style={{ flex: 1 }}>
          <Action titre={ecoute ? 'Fini' : 'À moi'} couleur={ecoute ? C.faute : C.cobalt} disabled={enr.etat === 'attente'}
            onPress={() => { if (ecoute) enr.arreter(); else { pret(); enr.demarrer(); } }}
            onLongPress={enr.simuler ? () => { pret(); enr.simuler!(`${SERVEUR_ESSAI}/maqam-chant.wav`); } : undefined} />
        </View>
      </View>
      {ecoute && <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux }}>{vive > 0 ? 'Je t’entends. Chante sur « aaa », à la hauteur qui te va.' : 'Vas-y, chante sur « aaa », à la hauteur qui te va.'}</Text>}
    </View>
  );
}
