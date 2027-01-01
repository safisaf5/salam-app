// S'entraîner : deux exercices tirés des études sur la mémoire (docs/memorization-research.md).
// · Écouter puis réciter : l'imam récite le passage quelques fois (3 par défaut, 5 au plus) pendant que le texte s'efface
//   peu à peu (indices qui s'estompent, Finley et al. 2011), puis on récite de mémoire : c'est l'essai de rappel qui
//   fixe le passage, pas la réécoute (Roediger et Karpicke 2006). Après un raté, une seule réécoute, pas une boucle.
// · Continue le verset : l'app montre le début d'un verset, ou la fin du verset d'avant (les jointures, là où l'on
//   bloque le plus), et l'on récite la suite de mémoire ; la correction vient tout de suite, mot à mot.
// · Premiers mots : le texte est caché sauf le premier mot de chaque verset, puis caché en entier quand c'est su.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Vers } from './icones';
import { Verre } from './Verre';
import { router } from 'expo-router';
import { C, P } from '../theme';
import { arreterLecture, jouerEnEntier } from '../lib/lecture';
import { passage } from '../donnees/minutage';
import { pistesVerset, recitantDe, versetAudio, type Piste } from '../donnees/recitants';
import { useRecitant } from '../lib/preferences';
import type { Exercice } from '../lib/exercices';
import type { MotSourate } from '../moteur/direct';
import type { EtatMot } from '../lib/recitation';
import { SERVEUR_ESSAI } from '../lib/essai';

interface S {
  mots: MotSourate[]; etats: Record<number, EtatMot>; ecoute: boolean; fileVide: boolean;
  demarrer: () => Promise<void>; arreter: () => void; simuler?: (url: string) => Promise<void>; allerA: (p: number) => void; effacer: (a: number, b: number) => void; retablir: () => void;
}
type Phase =
  | { m: 'menu' }
  | { m: 'boucle'; v1: number; v2: number; n: number; k: number; etape: 'reglage' | 'ecoute' | 'atoi' | 'resultat'; juste?: boolean; rates?: number }
  | { m: 'premiers'; v1: number; v2: number; aide: boolean; etape: 'reglage' | 'atoi' | 'resultat'; juste?: boolean; rates?: number }
  | { m: 'continue'; v: number; jointure: boolean; etape: 'question' | 'resultat'; juste?: boolean; rates?: number; serie: number };

const Bouton = ({ titre, onPress, onLongPress, plein, desactive }: { titre: string; onPress: () => void; onLongPress?: () => void; plein?: boolean; desactive?: boolean }) => (
  <Pressable onPress={onPress} onLongPress={onLongPress} disabled={desactive} accessibilityRole="button"
    style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', borderRadius: 22, paddingHorizontal: 17, backgroundColor: plein ? C.cobalt : C.cobaltClair, opacity: desactive ? 0.4 : pressed ? 0.7 : 1 })}>
    <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 15, color: !plein ? C.cobalt : C.sombre ? C.fond : '#fff' }}>{titre}</Text>
  </Pressable>
);

export function Entrainement({ s, numero, riwaya, versetVu, cacher, depart, onFermer }: {
  s: S; numero: number; riwaya: string; versetVu: number;
  /** null : texte normal ; sinon texte caché sauf ces places */
  cacher: (visibles: Set<number> | null) => void; depart?: Exercice; onFermer: () => void;
}) {
  const haut = useWindowDimensions().height;
  const nbVersets = s.mots.length ? s.mots[s.mots.length - 1].v : 1;
  // dix versets à partir de celui qu'on lit ; une sourate un peu plus longue se fait en entier
  const premiers = (): Phase => {
    const v1 = nbVersets <= 14 ? 1 : Math.min(versetVu, nbVersets), v2 = nbVersets <= 14 ? nbVersets : Math.min(nbVersets, v1 + 9);
    return { m: 'premiers', v1, v2, aide: true, etape: 'reglage' };
  };
  const [ph, setPh] = useState<Phase>(() => (depart === 'premiers' ? premiers() : { m: 'menu' }));
  const recitant = recitantDe(useRecitant(), riwaya);
  const nb = s.mots.length ? s.mots[s.mots.length - 1].v : 1;
  const bornes = useMemo(() => {
    const b: Record<number, [number, number]> = {};
    s.mots.forEach((m, i) => { b[m.v] = b[m.v] ? [b[m.v][0], i + 1] : [i, i + 1]; });
    return b;
  }, [s.mots]);
  const nbMots = (v: number) => (bornes[v] ? bornes[v][1] - bornes[v][0] : 0);
  const places = (v1: number, v2: number) => [bornes[v1]?.[0] ?? 0, bornes[v2]?.[1] ?? 0] as const;
  const vivant = useRef(true);
  useEffect(() => () => { vivant.current = false; gen.current++; arreterLecture(); cacher(null); s.retablir(); }, []);
  // chaque départ, « Réciter maintenant » ou fermeture change de génération : une boucle d'écoute plus ancienne s'arrête
  const gen = useRef(0);

  // résultat d'un essai de mémoire : à la fin de l'écoute du micro, on regarde les mots du passage
  const enCours = useRef<{ a: number; b: number; simule: boolean; visibles: number[] } | null>(null);
  const etatsRef = useRef(s.etats); etatsRef.current = s.etats;
  useEffect(() => {
    // les derniers souffles sont encore jugés après l'arrêt (l'inférence peut être longue) : on compte quand la file est vide
    if (s.ecoute || !s.fileVide || !enCours.current) return;
    const { a, b } = enCours.current; enCours.current = null;
    {
      const et = etatsRef.current;
      let rates = 0, fautes = 0;
      for (let i = a; i < b; i++) { const e = et[i]; if (!e || e === 'faute') rates++; if (e === 'faute') fautes++; }
      const juste = fautes === 0 && rates <= Math.floor((b - a) * 0.05);
      cacher(new Set(Array.from({ length: b - a }, (_, i) => a + i)));    // tout le passage se dévoile, fautes en rouge
      setPh((p) => (p.m === 'boucle' || p.m === 'premiers' ? { ...p, etape: 'resultat', juste, rates } : p.m === 'continue' ? { ...p, etape: 'resultat', juste, rates, serie: juste ? p.serie + 1 : 0 } : p));
    }
  }, [s.ecoute, s.fileVide]);
  // le passage est dit jusqu'au dernier mot : le micro s'arrête de lui-même, sans attendre un geste
  useEffect(() => {
    const c = enCours.current;
    if (!s.ecoute || !c || c.simule || s.etats[c.b - 1] === undefined) return;
    const t = setTimeout(() => { if (enCours.current === c) s.arreter(); }, 1200);
    return () => clearTimeout(t);
  }, [s.etats, s.ecoute]);

  // développement : un appui long sur « Réciter » envoie un enregistrement de la Fatiha au lieu du micro
  const simule = useRef(false);
  const enSimulation = (f: () => void) => (s.simuler ? () => { simule.current = true; f(); } : undefined);
  const reciter = (a: number, b: number, visibles: number[] = []) => {
    s.effacer(a, b);
    cacher(new Set(visibles));
    s.allerA(a);
    enCours.current = { a, b, simule: simule.current && !!s.simuler, visibles };
    if (simule.current && s.simuler) { simule.current = false; s.simuler(`${SERVEUR_ESSAI}/${riwaya === 'warsh' ? 'warsh-fatiha' : 'fatiha'}.wav`); }
    else s.demarrer();
  };

  // ---------- écouter puis réciter ----------
  const ecouter = async (v1: number, v2: number, n: number) => {
    const [a, b] = places(v1, v2);
    const g = ++gen.current;
    const encore = () => vivant.current && gen.current === g;
    for (let k = 0; k < n; k++) {
      if (!encore()) return;
      setPh((p) => (p.m === 'boucle' ? { ...p, k, etape: 'ecoute' } : p));
      // les mots s'effacent au fil des écoutes : tout visible d'abord, environ 1 sur n à la dernière
      cacher(new Set(Array.from({ length: b - a }, (_, i) => a + i).filter((pl) => ((pl * 7) % n) >= k)));
      for (let v = v1; v <= v2; v++) {
        const pistes = await pistesVerset(recitant, numero, v).catch(() => [] as Piste[]);
        // minutage des mots (quran.com, une seule piste) : le texte suit la voix de l'imam
        const va = pistes.length === 1 ? await versetAudio(recitant, numero, v, nbMots(v)).catch(() => null) : null;
        const info = { titre: `Écoute ${k + 1} sur ${n} · verset ${v}`, suivi: va?.mots.length ? { s: numero, v, mots: va.mots } : undefined };
        for (const p of pistes) {
          if (!encore()) return;
          if (!(await jouerEnEntier(p.url, p.debut, p.fin, 1, info).catch(() => false)) || !encore()) return;   // interrompue (Arrêter, « Réciter maintenant »)
        }
      }
    }
    if (encore()) setPh((p) => (p.m === 'boucle' ? { ...p, etape: 'atoi' } : p));
  };

  // ---------- continue le verset ----------
  const dernier = useRef(0);
  const question = (serie = 0) => {
    const longs = Object.entries(bornes).filter(([, [a, b]]) => b - a >= 4).map(([v]) => +v);
    if (!longs.length) return;
    let v = longs[Math.floor(Math.random() * longs.length)];
    if (v === dernier.current && longs.length > 1) v = longs[(longs.indexOf(v) + 1) % longs.length];
    dernier.current = v;
    const jointure = v > 1 && Math.random() < 0.5;
    const [a, b] = bornes[v];
    // indice : la fin du verset d'avant (jointure), ou les premiers mots du verset
    const indice = jointure ? Array.from({ length: Math.min(3, bornes[v - 1][1] - bornes[v - 1][0]) }, (_, i) => a - 1 - i) : [a, a + 1].filter((x) => x < b - 2);
    const debut = jointure ? a : a + indice.length;
    setPh({ m: 'continue', v, jointure, etape: 'question', serie });
    reciter(debut, b, indice);
  };
  const ecouterIndice = async (v: number, jointure: boolean) => {
    // l'imam dit l'indice : premiers mots (quran.com donne l'instant de chaque mot), ou la fin du verset d'avant.
    // Le micro se coupe pendant l'indice sans compter l'essai, puis se rouvre sur le même passage.
    const c = enCours.current;
    enCours.current = null;
    if (s.ecoute) s.arreter();
    const g = gen.current;
    try {
      const w = jointure ? v - 1 : v;
      const { url, debut, fin, mots: m } = await versetAudio(recitant, numero, w, nbMots(w));
      if (jointure) await jouerEnEntier(url, passage(m, Math.max(0, m.length - 3), m.length - 1)?.debut ?? debut, fin);
      else await jouerEnEntier(url, debut, passage(m, 0, 1)?.fin ?? debut + 2.5);
    } catch { /* pas de connexion : l'indice écrit suffit */ }
    if (c && vivant.current && gen.current === g) reciter(c.a, c.b, c.visibles);
  };

  // couché, ou avec un grand texte, la carte dépassait de l'écran : elle défile
  const carte = (contenu: React.ReactNode) => (
    <Verre rayon={30} teinte={C.sombre ? 'rgba(24,43,69,0.84)' : 'rgba(255,255,255,0.8)'} style={{ marginHorizontal: 12, maxHeight: Math.max(180, haut - 290) }}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 17, gap: 12 }}>{contenu}</ScrollView>
    </Verre>
  );
  const titre = (t: string) => <Text accessibilityRole="header" style={{ fontFamily: P.gras, fontSize: 18, lineHeight: 23, color: C.encre }}>{t}</Text>;
  const texte = (t: string) => <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 21, color: C.doux }}>{t}</Text>;
  /** un exercice du menu */
  const choix = (nom: string, aide: string, onPress: () => void, onLongPress?: () => void) => (
    <Pressable onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.trait, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: P.demi, fontSize: 16.5, color: C.encre }}>{nom}</Text>
        <Text style={{ fontFamily: P.normal, fontSize: 14, lineHeight: 19, color: C.doux, marginTop: 1 }}>{aide}</Text>
      </View>
      <Vers />
    </Pressable>
  );
  const ligne = (...b: React.ReactNode[]) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{b}</View>;
  const fermer = () => { gen.current++; arreterLecture(); if (s.ecoute) { enCours.current = null; s.arreter(); } cacher(null); onFermer(); };

  if (ph.m === 'menu') return carte(<>
    {titre('S’entraîner')}
    <View>
      {choix('Écouter puis réciter', 'L’imam récite 3 fois, le texte s’efface, puis c’est à toi.', () => setPh({ m: 'boucle', v1: Math.min(versetVu, nb), v2: Math.min(versetVu, nb), n: 3, k: 0, etape: 'reglage' }))}
      {choix('Continue le verset', 'Un début de verset au hasard : récite la suite.', () => question(), enSimulation(() => question()))}
      {choix('Premiers mots', 'Seul le premier mot de chaque verset reste visible.', () => setPh(premiers()))}
    </View>
    {ligne(<Bouton key="a" titre="Astuces pour cette sourate" onPress={() => { fermer(); router.push('/memoriser'); }} />, <Bouton key="f" titre="Fermer" onPress={fermer} />)}
  </>);

  if (ph.m === 'premiers') {
    const { v1, v2, aide, etape } = ph, nom = v1 === v2 ? `verset ${v1}` : `versets ${v1} à ${v2}`;
    const [a, b] = places(v1, v2);
    const aller = (avec: boolean) => {
      setPh({ ...ph, aide: avec, etape: 'atoi' });
      reciter(a, b, avec ? Array.from({ length: v2 - v1 + 1 }, (_, i) => bornes[v1 + i]?.[0]).filter((x) => x !== undefined) : []);
    };
    if (etape === 'reglage') return carte(<>
      {titre(`Premiers mots · ${nom}`)}
      {texte('Il ne reste que le premier mot de chaque verset. Récite le passage en entier.')}
      {ligne(
        <Bouton key="d-" titre="Début −" desactive={v1 <= 1} onPress={() => setPh({ ...ph, v1: v1 - 1 })} />,
        <Bouton key="d+" titre="Début +" desactive={v1 >= v2} onPress={() => setPh({ ...ph, v1: v1 + 1 })} />,
        <Bouton key="f-" titre="Fin −" desactive={v2 <= v1} onPress={() => setPh({ ...ph, v2: v2 - 1 })} />,
        <Bouton key="f+" titre="Fin +" desactive={v2 >= nb} onPress={() => setPh({ ...ph, v2: v2 + 1 })} />,
      )}
      {ligne(<Bouton key="go" plein titre="Réciter" onPress={() => aller(true)} onLongPress={enSimulation(() => aller(true))} />, <Bouton key="f" titre="Fermer" onPress={fermer} />)}
    </>);
    if (etape === 'atoi') return carte(<>
      {titre(`${aide ? 'Avec les premiers mots' : 'Sans aide'} · ${nom}`)}
      {texte(s.ecoute ? 'Récite jusqu’au bout, ou touche le micro pour finir.' : 'Touche le micro et récite.')}
      {ligne(<Bouton key="f" titre="Arrêter" onPress={fermer} />)}
    </>);
    return carte(<>
      {titre(ph.juste ? `Juste : ${nom}${aide ? ', avec les premiers mots' : ', sans aide'}` : `${ph.rates} mot${(ph.rates ?? 0) > 1 ? 's' : ''} manqué${(ph.rates ?? 0) > 1 ? 's' : ''} ou faux`)}
      {texte(!ph.juste ? 'Les mots en rouge sont ceux à revoir. Réécoute-les, puis recommence.' : aide ? 'Essaie maintenant sans rien à l’écran.' : 'Passage su. Redis-le demain pour le garder.')}
      {ligne(
        ph.juste && aide ? <Bouton key="s" plein titre="Sans aide" onPress={() => aller(false)} />
          : ph.juste ? <Bouton key="n" plein titre="Passage suivant" desactive={v2 >= nb} onPress={() => { cacher(null); setPh({ ...ph, v1: v2 + 1, v2: Math.min(nb, v2 + 1 + (v2 - v1)), aide: true, etape: 'reglage' }); }} />
          : <Bouton key="e" plein titre="Réessayer" onPress={() => aller(aide)} />,
        <Bouton key="f" titre="Fermer" onPress={fermer} />,
      )}
    </>);
  }

  if (ph.m === 'boucle') {
    const { v1, v2, n, k, etape } = ph;
    const nom = v1 === v2 ? `verset ${v1}` : `versets ${v1} à ${v2}`;
    const [a, b] = places(v1, v2);
    if (etape === 'reglage') return carte(<>
      {titre(`Écouter puis réciter · ${nom}`)}
      {ligne(
        <Bouton key="-" titre="− verset" desactive={v2 <= v1} onPress={() => setPh({ ...ph, v2: v2 - 1 })} />,
        <Bouton key="+" titre="+ verset" desactive={v2 >= nb || v2 - v1 >= 4} onPress={() => setPh({ ...ph, v2: v2 + 1 })} />,
        ...[1, 3, 5].map((x) => <Bouton key={x} titre={`${x} écoute${x > 1 ? 's' : ''}`} plein={x === n} onPress={() => setPh({ ...ph, n: x })} />),
      )}
      {texte(`Imam : ${recitant.nom}. Mieux vaut peu d’écoutes et un vrai essai de mémoire que beaucoup d’écoutes.`)}
      {ligne(<Bouton key="go" plein titre="Commencer" onPress={() => ecouter(v1, v2, n)} />, <Bouton key="f" titre="Fermer" onPress={fermer} />)}
    </>);
    if (etape === 'ecoute') return carte(<>
      {titre(`Écoute ${k + 1} sur ${n} · ${nom}`)}
      {texte(k === 0 ? 'Suis le texte des yeux.' : 'Le texte s’efface : complète de tête les mots qui manquent.')}
      {ligne(
        <Bouton key="r" plein={k >= 1} titre="Réciter maintenant" onPress={() => { gen.current++; arreterLecture(); setPh({ ...ph, etape: 'atoi' }); reciter(a, b); }} />,
        <Bouton key="f" titre="Arrêter" onPress={fermer} />,
      )}
    </>);
    if (etape === 'atoi') return carte(<>
      {titre(`À toi : ${nom}, de mémoire`)}
      {texte(s.ecoute ? 'Récite, puis touche le micro pour finir.' : 'Touche « Réciter » et dis le passage sans regarder.')}
      {!s.ecoute && ligne(<Bouton key="r" plein titre="Réciter" onPress={() => reciter(a, b)} onLongPress={enSimulation(() => reciter(a, b))} />, <Bouton key="f" titre="Fermer" onPress={fermer} />)}
    </>);
    return carte(<>
      {titre(ph.juste ? `Juste : ${nom} récité de mémoire` : `${ph.rates} mot${(ph.rates ?? 0) > 1 ? 's' : ''} manqué${(ph.rates ?? 0) > 1 ? 's' : ''} ou faux`)}
      {texte(ph.juste ? 'Pour le garder : redis-le une ou deux fois plus tard dans la journée, puis demain.' : 'Regarde les mots en rouge, réécoute une fois, puis réessaie de mémoire.')}
      {ligne(
        ph.juste ? <Bouton key="s" plein titre="Passage suivant" desactive={v2 >= nb} onPress={() => setPh({ ...ph, v1: v2 + 1, v2: Math.min(nb, v2 + 1 + (v2 - v1)), etape: 'reglage' })} />
          : <Bouton key="1" plein titre="Réécouter une fois" onPress={() => ecouter(v1, v2, 1)} />,
        <Bouton key="e" titre="Réessayer" onPress={() => { setPh({ ...ph, etape: 'atoi' }); reciter(a, b); }} />,
        <Bouton key="f" titre="Fermer" onPress={fermer} />,
      )}
    </>);
  }

  const { v, jointure, etape, serie } = ph;
  if (etape === 'question') return carte(<>
    {titre(jointure ? `Après le verset ${v - 1}, que vient-il ?` : `Continue le verset ${v}`)}
    {texte(s.ecoute ? `Récite ${jointure ? `le verset ${v}` : 'la suite du verset'} de mémoire, puis touche le micro pour finir.` : 'Touche le micro et récite la suite.')}
    {ligne(<Bouton key="i" titre="Écouter l’indice" onPress={() => ecouterIndice(v, jointure)} />, <Bouton key="f" titre="Arrêter" onPress={fermer} />)}
  </>);
  return carte(<>
    {titre(ph.juste ? `Juste${serie > 1 ? ` · ${serie} de suite` : ''}` : `${ph.rates} mot${(ph.rates ?? 0) > 1 ? 's' : ''} à revoir dans le verset ${v}`)}
    {!ph.juste && texte('Le verset est dévoilé : regarde où tu as bloqué, écoute-le une fois, puis passe au suivant.')}
    {ligne(
      <Bouton key="n" plein titre="Suivant" onPress={() => question(serie)} />,
      !ph.juste ? <Bouton key="e" titre="Écouter le verset" onPress={async () => { for (const p of await pistesVerset(recitant, numero, v).catch(() => [] as Piste[])) if (!(await jouerEnEntier(p.url, p.debut, p.fin))) break; }} /> : null,
      <Bouton key="f" titre="Fermer" onPress={fermer} />,
    )}
  </>);
}
