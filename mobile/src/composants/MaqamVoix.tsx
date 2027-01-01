// « Ma voix » : on récite ce qu'on veut, l'app dessine la mélodie et dit à quel maqam elle ressemble. Elle se tait quand elle doute.
import { useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { C, P } from '../theme';
import { ficheDe } from '../donnees/maqams';
import { SuiviMelodie } from '../moteur/melodie';
import { verdict, type Reponse } from '../moteur/maqam';
import { useEnregistreur } from '../lib/enregistreur';
import { SERVEUR_ESSAI } from '../lib/essai';
import { jouer } from '../lib/lecture';
import { avis } from '../lib/maqams';
import { ecrireWav } from '../lib/wav';
import { Action, OR } from './Marge';
import { Courbe, Echelle } from './Melodie';

/** la note de repos est donnée sans son octave : on prend celle juste sous le milieu de la voix */
function placer(repos: number, h: Float32Array): number {
  const v = Array.from(h).filter((x) => x > 0).sort((a, b) => a - b), m = v[v.length >> 1] ?? 55;
  return repos + 12 * Math.floor((m + 1.5 - repos) / 12);
}

export function MaqamVoix({ ouvrir }: { ouvrir: (id: string) => void }) {
  const [calcul, setCalcul] = useState(false);
  const [r, setR] = useState<{ rep: Reponse; h: Float32Array; uri: string | null } | null>(null);
  const suivi = useRef(new SuiviMelodie()), numero = useRef(0);
  const enr = useEnregistreur((x) => {
    setCalcul(true);
    setTimeout(async () => {                       // laisse l'écran montrer « Je cherche… » avant le calcul
      try {
        const { h } = suivi.current.finir(), rep = await avis(h);
        let uri: string | null = null;
        try { uri = ecrireWav(x, `maqam-voix-${numero.current++ % 2}.wav`); } catch { /* plus de place : pas de réécoute */ }
        if (__DEV__) console.log('[salam] maqam', rep.voix, JSON.stringify(rep.ordre.slice(0, 3)));
        setR({ rep, h, uri });
      } finally { setCalcul(false); }
    }, 30);
  }, 90, (x) => suivi.current.ajouter(x));
  const ecoute = enr.etat === 'ecoute', v = r && verdict(r.rep), [a, b] = r?.rep.ordre ?? [];
  const texte = { fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte } as const;
  const m = r && a ? ficheDe(a.nom) : null;
  const titre = !v ? '' : v.sorte === 'court' ? 'C’est trop court' : v.sorte === 'nom' ? `Ta mélodie suit le ${ficheDe(v.nom).nom}`
    : v.sorte === 'deux' ? `Entre le ${ficheDe(v.noms[0]).nom} et le ${ficheDe(v.noms[1]).nom}` : 'Je n’entends pas un maqam précis';
  return (
    <View style={{ gap: 14, paddingTop: 14 }}>
      <Text style={texte}>Récite un passage que tu connais, entre 30 et 60 secondes, comme tu le fais d’habitude. Ta voix reste sur ton téléphone.</Text>
      <Action titre={ecoute ? `Arrêter (${Math.floor(enr.duree)} s)` : r ? 'Recommencer' : 'Réciter'} couleur={ecoute ? C.faute : C.cobalt} disabled={enr.etat === 'attente' || calcul}
        onPress={() => { if (ecoute) enr.arreter(); else { suivi.current = new SuiviMelodie(); setR(null); enr.demarrer(); } }}
        onLongPress={enr.simuler ? () => { suivi.current = new SuiviMelodie(); setR(null); enr.simuler!(`${SERVEUR_ESSAI}/maqam-voix.wav`); } : undefined} />
      {ecoute && (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.trait, overflow: 'hidden' }} accessible accessibilityLabel={enr.duree < 30 ? 'Continue encore un peu' : 'Tu peux t’arrêter'}>
          <View style={{ height: 6, width: `${Math.min(100, (enr.duree / 30) * 100)}%`, backgroundColor: enr.duree < 30 ? OR : C.cobalt }} />
        </View>
      )}
      {calcul && <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><ActivityIndicator color={C.cobalt} /><Text style={texte}>Je cherche…</Text></View>}
      {r && v && m && (
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 22, lineHeight: 28, color: C.encre }}>{titre}</Text>
          <Text style={texte}>
            {v.sorte === 'court' ? `J’ai entendu ${Math.round(r.rep.voix)} secondes de voix. Il m’en faut une trentaine pour me prononcer.`
              : v.sorte === 'nom' ? `${a.p >= 0.8 ? 'J’en suis presque sûr.' : `J’en suis assez sûr. Il y a aussi un peu de ${ficheDe(b.nom).nom}.`} ${m.oreille}`
              : v.sorte === 'deux' ? 'Les deux se ressemblent, et je n’arrive pas à trancher. Récite un peu plus longtemps, sans changer de mélodie.'
              : 'C’est normal quand on récite simplement, ou quand on change de mélodie en route. Ce n’est pas une faute.'}
          </Text>
          {v.sorte !== 'court' && (
            <>
              <Courbe h={r.h} m={m} repos={placer(r.rep.repos[m.id], r.h)} />
              <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>
                Le trait plein, c’est ta voix. Les lignes sont les notes du {m.nom}, et la ligne dorée la note de repos. Fais glisser pour voir la suite.
              </Text>
            </>
          )}
          {v.sorte === 'nom' && <Echelle m={m} />}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {r.uri && <View style={{ flex: 1 }}><Action contour hauteur={46} titre="Me réécouter" onPress={() => { jouer(r.uri!, 0, null, 1, { titre: 'Ta récitation' }).catch(() => {}); }} /></View>}
            {v.sorte === 'nom' && <View style={{ flex: 1 }}><Action contour hauteur={46} titre={`Leçon ${m.nom}`} onPress={() => ouvrir(m.id)} /></View>}
          </View>
        </View>
      )}
      <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 18, color: C.doux }}>
        Essai. Sur des récitateurs confirmés, quand l’app donne un nom après 30 secondes, il est juste 9 fois sur 10. Avec une voix d’amateur, elle peut se tromper plus souvent.
      </Text>
    </View>
  );
}
