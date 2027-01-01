// La séance de récitation : micro → souffles → suivi mot à mot pendant le souffle, correction à la fin.
// Tout tourne sur le téléphone (modèle ONNX + moteur de règles porté du Python).
import { etatUnite, reussir, uniteDe, unites } from './progression';
import { titreNiveau, type Niveau } from '../moteur/niveaux';
import type { Niveau as ChoixNiveau } from './preferences';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream } from 'expo-audio';
import { arreterLecture, avantDeJouer, jouer } from './lecture.ts';
import { entendre } from '../moteur/ecoute.ts';
import { corriger, FENETRE_SUIVI, justeAvant, PAS_REPERAGE, PAS_SUIVI, Reechantillonneur, sourate, Souffles, suivre, suivreFin, SR, type MotCorrige, type MotSourate, type Souffle } from '../moteur/direct.ts';
import { calibrer, deuxLectures, ressources, toutLeCoran, type Ressources, type Riwaya } from './ressources.ts';
import { INDICES_MAX_RIWAYA, indiceRiwaya, SOUFFLES_MAX_RIWAYA, trancher } from '../moteur/riwaya.ts';
import { construire, type Mushaf } from '../moteur/mushaf.ts';
import { chercher, choisir, mesurer, resserrer, SUR_MAX, surMax } from '../moteur/recherche.ts';
import { apresPreambule, preambule, reperer, type Lieu } from '../moteur/reperage.ts';
import { basmalaSeule, formule, FORMULES, motsBasmala, ouvreRakaa } from '../moteur/priere.ts';
import { ecouteVerrouille, noterReprise } from './preferences';
import { interrompreActivite, reprendreActivite } from './activite';
import { ecrireWav } from './wav.ts';
import { ESSAI, lireClip } from './essai.ts';
import { sansEntendu } from './suivi.ts';
import { dossierSouffles, fautesDe, garderFautes } from './fautesGardees.ts';
import { mettreDeCote } from './aTrier.ts';
import { proposer } from './coranEnregistre.ts';
import { changerLectureSeance, commencerSeance, comprendre, finirSeance, noterSouffle, seanceCourante, type SouffleH } from './historique.ts';

export type EtatMot = 'entendu' | 'ok' | 'faute' | 'conseil';

/** audio : WAV du souffle ; souffle : son identifiant ; contexte : de 3 mots avant à 3 mots après, dans ce souffle */
export interface Faute extends MotCorrige { audio: string; souffle: string; contexte: { debut: number; fin: number } | null }

/** journal d'une prière : ce qui a été récité, les paroles reconnues et les fautes, rak‘a par rak‘a */
export interface FautePriere extends Faute { rakaa: number; s: number }
export interface BilanPriere {
  debut: number; fin: number; rakaat: number;
  riwaya?: Riwaya;                                          // lecture de la prière (police et numérotation)
  formules: Record<string, number>;                         // nom → nombre de fois
  salams: number[];                                         // rak‘a où un salam a été entendu (tarawih : un toutes les 2)
  passages: { rakaa: number; s: number; v1: number; v2: number }[];
  fautes: FautePriere[];
}

export interface Seance {
  pret: boolean; erreur: string | null; recharger: () => void; ecoute: boolean; niveau: number;
  /** plus aucun souffle en attente ni en cours d'inférence : tout ce qui a été dit est jugé */
  fileVide: boolean;
  mushaf: Mushaf | null; rakaat: number; formule: string;
  bilanPriere: BilanPriere | null; fermerBilan: () => void;
  /** prière : l'imam bloque (silence au milieu d'un verset, ou il revient en arrière) → mot à souffler, sinon null */
  souffleur: number | null;
  /** prière : dernière faute claire entendue (place dans la sourate), effacée après quelques secondes */
  alerte: number | null;
  mots: MotSourate[]; etats: Record<number, EtatMot>; fautes: Record<number, Faute>; courant: number;
  message: string;
  demarrer: (depart?: number) => Promise<void>; arreter: () => void; allerA: (place: number) => void;
  /** la position est confirmée par la voix : le mot en cours peut être montré */
  suit: boolean;
  rejouer: (uri: string, debut: number, fin: number, vitesse?: number) => void;
  retirer: (place: number) => void;              // faute traitée (corrigée, ou pas une faute) : le mot repasse en bleu
  /** exercice : les mots [a, b) redeviennent neutres (ni récités ni fautifs) avant d'être récités de mémoire */
  effacer: (a: number, b: number) => void;
  retablir: () => void;
  /** les derniers souffles se corrigent encore après l'arrêt : le bilan attend que ce soit fini */
  enCloture: boolean;
  /** tout ce qui a été jugé pendant la séance, « sourate:place » → état, même après un saut ailleurs dans le Coran */
  juges: () => Map<string, EtatMot>;
  simuler?: (url: string) => Promise<void>;     // développement : faire passer un enregistrement par la chaîne
}

const DECOUPAGE = require('../donnees/mushaf.json');

/** priere : on écoute sans s'arrêter, on reconnaît les paroles de la prière et on suit la récitation où qu'elle aille.
 *  changerSourate : appelé quand la récitation passe dans une autre sourate (trouvée dans tout le Coran).
 *  lectureAuto : au début de chaque séance, reconnaître Hafs ou Warsh ; changerRiwaya bascule l'app sur l'autre. */
/** continuer d'écouter app de côté : sur iPhone seulement, Android demanderait un service permanent */
const continuer = () => Platform.OS === 'ios' && ecouteVerrouille();

export function useRecitation(numero: number, niveauCorrection: ChoixNiveau = 'auto',
  opts: { priere?: boolean; changerSourate?: (s: number) => void; riwaya?: Riwaya; garderFautes?: boolean;
    lectureAuto?: boolean; changerRiwaya?: (r: Riwaya) => void; proposerGarder?: boolean } = {}): Seance {
  const riwaya = opts.riwaya ?? 'hafs';
  const riwayaRef = useRef(riwaya); riwayaRef.current = riwaya;
  const [res, setRes] = useState<Ressources | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [mots, setMots] = useState<MotSourate[]>([]);
  const [etats, setEtats] = useState<Record<number, EtatMot>>({});
  const [fautes, setFautes] = useState<Record<number, Faute>>({});
  const [courant, setCourant] = useState(0);
  const courantRef = useRef(0); courantRef.current = courant;
  const [souffleur, setSouffleur] = useState<number | null>(null);
  const [alerte, setAlerte] = useState<number | null>(null);
  const derniereVoix = useRef(0), vueRef = useRef(''), recul = useRef(false), plusLoin = useRef(0);
  const minuterieAlerte = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [ecoute, setEcoute] = useState(false);
  const [niveau, setNiveau] = useState(0);
  const [message, setMessage] = useState('');
  const p = useRef(0);                         // mot attendu (indice dans la sourate)
  // ancre : la position p a été confirmée par la voix (ou choisie en touchant un mot). Sans ancre, la page affichée
  // n'est qu'une supposition : un passage n'y est accepté que s'il ressemble nettement, sinon on cherche partout.
  const ancre = useRef(false);
  const [suit, setSuit] = useState(false);
  // tant qu'il n'y a pas d'ancre : la page que l'on regardait en commençant (préférée si le texte revient ailleurs), et le
  // dernier passage repéré pendant le souffle (repere : la page y est déjà allée)
  const suppose = useRef({ s: numero, place: 0 }), vise = useRef<{ a: number; b: number } | null>(null), repere = useRef(false);
  const apresIntro = useRef<false | 'taawwudh' | 'basmala'>(false);     // on vient de le dire : la suite peut être n'importe où
  const sourateRef = useRef(numero);    // la sourate de motsRef (numero change un peu avant)
  const ancrer = (x: boolean) => { ancre.current = x; setSuit(x); };
  const choisi = useRef<number | null>(null);  // un mot touché avant « Réciter » : on part de là
  const cloture = useRef<Promise<void> | null>(null);   // les derniers souffles de la séance d'avant se corrigent encore
  const [enCloture, setEnCloture] = useState(false);
  const juges = useRef(new Map<string, EtatMot>());
  const flux = useRef(false), dernierTampon = useRef(0);   // micro ouvert, et quand il a donné du son pour la dernière fois
  const [essai, setEssai] = useState(0);       // « Réessayer » après un chargement raté
  const occupe = useRef(false);
  const [fileVide, setFileVide] = useState(true);
  const file = useRef<Float32Array[]>([]);
  const reech = useRef<Reechantillonneur | null>(null);
  const nSouffle = useRef(0);
  const hist = useRef(new WeakMap<Float32Array, SouffleH>());   // souffle → sa ligne dans l'historique
  const [mushaf, setMushaf] = useState<Mushaf | null>(null);
  const [rakaat, setRakaat] = useState(0);
  const [vue, setVue] = useState(''); vueRef.current = vue;
  // passage ambigu : on attend la suite ; les souffles en attente sont gardés pour être corrigés une fois l'endroit trouvé
  const enAttente = useRef<{ entendu: string; n: number; p: number; souffles: { x: Awaited<ReturnType<typeof entendre>>; audio: Float32Array; duree: number }[] } | null>(null);
  // dernier souffle pas reconnu : jugé après coup, si le suivant montre qu'il venait juste avant
  const perdu = useRef<{ x: Awaited<ReturnType<typeof entendre>>; audio: Float32Array; duree: number } | null>(null);
  // la sourate vers laquelle on part : avec le souffle corrigé (r), ou repérée pendant le souffle (vise), à confirmer à la fin
  const saut = useRef<{ s: number; vise: { a: number; b: number } } | { s: number; vise?: undefined; r: Extract<Souffle, { reconnu: true }>; audio: Float32Array; avant?: { r: Extract<Souffle, { reconnu: true }>; audio: Float32Array }[] } | null>(null);
  const optsRef = useRef(opts); optsRef.current = opts;
  const numeroRef = useRef(numero); numeroRef.current = numero;
  const resRef = useRef(res); resRef.current = res;
  const rakaatRef = useRef(0); rakaatRef.current = rakaat;
  const journal = useRef<BilanPriere | null>(null);
  const fatihaFin = useRef(-1);           // en prière : où l'on en est dans la Fatiha (index du mot suivant)
  const apresFatiha = useRef(true);       // vrai au départ, puis dès qu'un passage hors Fatiha est récité
  const [bilanPriere, setBilanPriere] = useState<BilanPriere | null>(null);
  // lecture reconnue au début de la séance : cumul des indices (> 0 Warsh), souffles comptés, décision prise
  const lecture = useRef({ cumul: 0, n: 0, vus: 0, fini: false, souffles: [] as Float32Array[] });
  const aReprendre = useRef<{ riwaya: Riwaya; souffles: Float32Array[] } | null>(null);   // à refaire passer avec l'autre lecture
  const pomperRef = useRef<() => void>(() => {});

  useEffect(() => {
    let vivant = true;
    setErreur(null);
    ressources(riwaya).then((r) => { if (vivant) setRes(r); }, (e) => { if (vivant) setErreur(String(e?.message ?? e)); });
    return () => { vivant = false; };
  }, [riwaya, essai]);
  // pages, juz, hizb et recherche dans tout le Coran : découpage et numérotation de Hafs seulement
  // l'index de recherche se prépare tout de suite après, et pas au premier souffle
  useEffect(() => {
    if (!res) return;
    const m = res.riwaya === 'hafs' ? construire(res.coran, DECOUPAGE) : null;
    setMushaf(m);
    let vivant = true;
    const t = setTimeout(() => toutLeCoran(res, m?.mots), 600);
    const c = setTimeout(() => { calibrer(res, () => vivant && !flux.current && !occupe.current).catch((e) => console.warn('[salam] calcul', e)); }, 4000);
    return () => { vivant = false; clearTimeout(t); clearTimeout(c); };
  }, [res]);
  useEffect(() => {
    if (!res) return;
    const t = sourate(res.coran, numero);
    // les fautes gardées de cette sourate reviennent en rouge
    // en prière, la page repart propre : pas de fautes d'entraînement qui reviennent
    const g = journal.current ? {} : fautesDe(riwaya, numero);
    const e: Record<number, EtatMot> = {};
    for (const f of Object.values(g)) if (f.place < t.length) e[f.place] = f.ok ? 'conseil' : 'faute';
    setMots(t); motsRef.current = t; sourateRef.current = numero; setEtats(e); setFautes(g); fautesRef.current = g; fautesPour.current = numero;
    // un souffle en attente (texte qui revient ailleurs) reste à corriger si c'est le suivi qui a trouvé la page
    if (saut.current?.vise && saut.current.s === numero && enAttente.current) enAttente.current.p = saut.current.vise.a;
    else enAttente.current = null;
    suivi.current.clear();
    recul.current = false; plusLoin.current = 0;  // autre sourate : le souffleur repart de zéro
    const j = saut.current; saut.current = null;
    if (j?.vise && j.s === numero) {
      // arrivé ici pendant le souffle : les mots déjà dits s'allument, la fin du souffle confirmera
      const { a, b } = j.vise;
      for (let k = a; k < b; k++) if (!e[k]) e[k] = 'entendu';
      setEtats({ ...e }); p.current = a; setCourant(b); ancrer(false); setSuit(true); choisi.current = null;
    } else if (j && !j.vise && j.s === numero) { for (const a of j.avant ?? []) appliquer(a.r, a.audio); appliquer(j.r, j.audio); }
    else { setCourant(0); p.current = 0; ancrer(false); choisi.current = null; }
    // après un changement de lecture, le souffle qui l'a décidé repasse avec le bon modèle et le bon texte
    const ar = aReprendre.current;
    if (ar && ar.riwaya === res.riwaya) { aReprendre.current = null; file.current.unshift(...ar.souffles); setTimeout(() => pomperRef.current(), 0); }
  }, [res, numero]);

  useEffect(() => { if (ESSAI) console.log('[salam] essai : place', numero, courant, Object.keys(etats).length); }, [numero, courant, etats]);
  const motsRef = useRef(mots); motsRef.current = mots;
  const mushafRef = useRef(mushaf); mushafRef.current = mushaf;
  const choixRef = useRef(niveauCorrection); choixRef.current = niveauCorrection;
  /** niveau de correction à cette place : fixe, ou celui de son passage (progression) ; la prière garde le niveau 3 */
  const niveauPour = useCallback((s: number, ms: MotSourate[], place: number): Niveau => {
    const c = choixRef.current;
    if (c !== 'auto') return c;
    if (optsRef.current.priere) return 3;
    return etatUnite(riwayaRef.current, uniteDe(unites(s, ms, mushafRef.current), place).cle).niveau;
  }, []);
  // passages récités pendant la séance : mots entendus et fautes, pour monter de niveau quand un passage est fini
  const suivi = useRef(new Map<string, { vus: Set<number>; fautes: Set<number> }>());
  const fautesRef = useRef(fautes); fautesRef.current = fautes;
  // enregistre les fautes de la sourate affichée dès qu'elles changent (pas en mode prière : rak‘a après rak‘a, elles repartent à zéro)
  const fautesPour = useRef(0);
  useEffect(() => {
    if (fautesPour.current !== numero || journal.current || res?.riwaya !== riwaya) return;
    garderFautes(riwaya, numero, fautes);
  }, [fautes]);

  /** note un souffle dans le journal de la prière : passage récité, rak‘a, fautes avec leur son */
  const journaliser = useCallback((r: Extract<Souffle, { reconnu: true }>, s: number, uri: string, souffle: string,
    contexte: (i: number) => { debut: number; fin: number } | null) => {
    const j = journal.current;
    if (!j || !optsRef.current.priere) return;
    const k = Math.max(1, rakaatRef.current);
    const vs = r.mots.map((m) => m.verset).filter((v): v is number => v != null);
    if (vs.length) {
      const der = j.passages[j.passages.length - 1];
      const v1 = Math.min(...vs), v2 = Math.max(...vs);
      if (der && der.rakaa === k && der.s === s && v1 <= der.v2 + 1) der.v2 = Math.max(der.v2, v2);
      else j.passages.push({ rakaa: k, s, v1, v2 });
      if (s !== 1) noterReprise(s, Math.max(...vs), riwayaRef.current);
    }
    r.mots.forEach((m, i) => {
      if (!m.ok || m.conseils.length) j.fautes.push({ ...m, audio: uri, souffle, contexte: contexte(i), rakaa: k, s });
    });
  }, []);

  /** progression : un passage entièrement récité sans faute monte d'un niveau ; renvoie le message à montrer */
  const progresser = useCallback((r: Extract<Souffle, { reconnu: true }>): string | null => {
    if (choixRef.current !== 'auto' || optsRef.current.priere) return null;
    const ms = motsRef.current, us = unites(numeroRef.current, ms, mushafRef.current);
    let msg: string | null = null;
    for (const m of r.mots) {
      const u = uniteDe(us, m.place);
      let x = suivi.current.get(u.cle);
      if (!x) suivi.current.set(u.cle, (x = { vus: new Set(), fautes: new Set() }));
      x.vus.add(m.place);
      if (!m.ok) x.fautes.add(m.place);
    }
    for (const u of us) {
      const x = suivi.current.get(u.cle);
      if (!x || x.vus.size < u.b - u.a) continue;
      suivi.current.delete(u.cle);
      const avant = etatUnite(riwayaRef.current, u.cle);
      if (x.fautes.size) { msg = `${x.fautes.size} faute${x.fautes.size > 1 ? 's' : ''} sur ${u.nom} : encore une fois au niveau ${titreNiveau(avant.niveau)}`; continue; }
      if (avant.maitrise) { msg = `${u.nom[0].toUpperCase()}${u.nom.slice(1)} : toujours sans faute, niveau Professeur`; continue; }
      const e = reussir(riwayaRef.current, u.cle);
      msg = e.maitrise ? `Bravo : ${u.nom} est maîtrisée au niveau Professeur`
        : `Sans faute ! ${u.nom[0].toUpperCase()}${u.nom.slice(1)} passe au niveau ${e.niveau} : ${titreNiveau(e.niveau)}`;
    }
    return msg;
  }, []);

  /** colore les mots d'un souffle corrigé, garde les fautes, avance */
  const appliquer = useCallback((r: Extract<Souffle, { reconnu: true }>, audio: Float32Array) => {
    const souffle = `s${Date.now().toString(36)}-${nSouffle.current++}`;
    // l'audio d'un souffle fautif est gardé avec ses fautes ; les autres restent dans le cache
    const fautif = r.mots.some((m) => !m.ok || m.conseils.length);
    const uri = ecrireWav(audio, `${souffle}.wav`, SR, fautif ? dossierSouffles() : undefined);
    // garder : une faute reste en rouge, même redite juste, jusqu'à ce qu'on la marque corrigée
    const garder = optsRef.current.garderFautes !== false;
    const avant = fautesRef.current;
    // premier souffle jugé de la séance : on relit à partir d'ici, les « bien dits » d'une séance d'avant repartent neutres
    // et la page se colore de nouveau avec la voix. Ce qui est au-dessus, et les fautes gardées, ne bougent pas
    const relit = !juges.current.size && !optsRef.current.priere;
    setEtats((e) => {
      const n = { ...e };
      if (relit) for (const k of Object.keys(n)) if (Number(k) >= r.a && n[Number(k)] === 'ok') delete n[Number(k)];
      for (const m of r.mots) {
        const etat = !m.ok ? 'faute' : m.conseils.length ? 'conseil' : 'ok';
        n[m.place] = etat === 'ok' && garder && avant[m.place] ? (avant[m.place].ok ? 'conseil' : 'faute') : etat;
      }
      return n;
    });
    for (const m of r.mots) {
      const cle = `${numeroRef.current}:${m.place}`;
      if (!(garder && m.ok && juges.current.get(cle) === 'faute')) juges.current.set(cle, !m.ok ? 'faute' : m.conseils.length ? 'conseil' : 'ok');
    }
    const contexte = (i: number) => {
      let a = Infinity, b = -Infinity;
      for (let j = Math.max(0, i - 3); j <= Math.min(r.mots.length - 1, i + 3); j++) {
        const m = r.mots[j];
        if (m.debut != null) a = Math.min(a, m.debut);
        if (m.fin != null) b = Math.max(b, m.fin);
      }
      return a < b ? { debut: Math.max(0, a - 0.15), fin: b + 0.15 } : null;
    };
    setFautes((f) => {
      const n = { ...f };
      r.mots.forEach((m, i) => {
        if (!m.ok || m.conseils.length) n[m.place] = { ...m, audio: uri, souffle, contexte: contexte(i) };
        else if (!garder) delete n[m.place];
      });
      return n;
    });
    // versets complets et parfaits : mis de côté sans rien ouvrir, à trier plus tard (jugés au niveau d'avant la montée de niveau)
    if (!optsRef.current.priere && optsRef.current.proposerGarder !== false) {
      const ms = motsRef.current, s = numeroRef.current;
      const niveau = Math.min(...r.mots.map((m) => niveauPour(s, ms, m.place)));
      // seulement à partir du niveau Tajwid : un enregistrement gardé doit pouvoir servir de référence
      const pr = niveau < 4 ? null : proposer(riwayaRef.current, s, r.mots, audio, niveau, (v) => ms.flatMap((m, k) => (m.v === v ? [k] : [])));
      if (pr) mettreDeCote(pr);
    }
    const monte = progresser(r);
    journaliser(r, numeroRef.current, uri, souffle, contexte);
    comprendre(hist.current.get(audio), { sourate: numeroRef.current, id: souffle, mots: r.mots, rakaat: rakaatRef.current });
    // l'imam revient en arrière (il cherche la suite) : le souffleur montrera où il en était
    if (r.a < plusLoin.current - 2) recul.current = true;
    if (r.b >= plusLoin.current) { recul.current = false; plusLoin.current = r.b; }
    p.current = r.suivant ?? r.b;
    setCourant(p.current);
    ancrer(true);
    if (optsRef.current.priere) {
      // en prière, pas de bandeau à lire : la faute claire s'allume quelques secondes en haut du texte
      // seulement une faute nette (mot changé ou sauté, ou plusieurs sons faux) : une voyelle douteuse ne mérite pas
      // d'attirer l'œil de l'imam ; elle reste en rouge dans le texte et dans le bilan
      const f = r.mots.find((m) => !m.ok && (m.regles.includes('word') || m.regles.length >= 2));
      if (__DEV__) r.mots.filter((m) => !m.ok).forEach((m) => console.log('[salam] faute', m.texte, m.regles.join(','), m === f ? '→ alerte' : ''));
      if (f) { setAlerte(f.place); clearTimeout(minuterieAlerte.current); minuterieAlerte.current = setTimeout(() => setAlerte(null), 8000); }
      setMessage('');
    } else setMessage(monte ?? '');   // les fautes se comptent dans la bulle
  }, []);

  const traiterSouffle = useCallback(async (audio: Float32Array) => {
    if (!res) return;
    if (aReprendre.current) { aReprendre.current.souffles.push(audio); return; }   // l'autre lecture se charge
    const t0 = Date.now();
    // un souffle repassé après un changement de lecture est déjà dans l'historique
    const h = hist.current.get(audio) ?? noterSouffle(audio, SR);
    if (h) hist.current.set(audio, h);
    const l = lecture.current;
    if (!l.fini && optsRef.current.lectureAuto) l.souffles.push(audio);
    let x = await entendre(audio.subarray(0, SR * 29), res.meta, res.modele, res.riwaya);
    if (resRef.current !== res) { file.current.unshift(audio); return; }   // la lecture a changé pendant l'écoute
    if (__DEV__) console.log('[salam] souffle', (audio.length / SR).toFixed(1), 's →', x.entendu, `(${Date.now() - t0} ms, file ${file.current.length})`);
    const duree = audio.length / SR, priere = !!optsRef.current.priere;
    const numero = sourateRef.current;      // le suivi a pu changer de page pendant l'écoute
    const provisoire = repere.current;      // la page affichée vient du suivi de ce souffle : à confirmer
    vise.current = null; repere.current = false;
    // les mots marqués « entendu » par le suivi étaient provisoires : la correction du souffle décide
    setEtats((e) => sansEntendu(e)); setCourant(p.current);
    const ici0 = (y: typeof x) => corriger(motsRef.current, p.current, y, duree, (a) => niveauPour(numero, motsRef.current, a));
    let r = ici0(x);
    // libre : on ne sait pas encore où l'on est, ou l'on vient de dire la basmala (elle ouvre souvent autre chose)
    const libre = !priere && (!ancre.current || apresIntro.current);
    const brutEntendu = x.entendu;
    // « a‘oudhou… bismillah… » d'un seul souffle avec la suite : on juge la suite
    const suite = libre ? apresPreambule(x) : null;
    if (suite) { const r2 = ici0(suite); if (r2.reconnu && r2.ecart + 0.05 < (r.reconnu ? r.ecart : 1)) { r = r2; x = suite; } }
    // paroles de la prière (takbir, tasmi‘, tasbih, salam…) : reconnues, jamais corrigées
    const f = formule(x.entendu);
    // Hafs ou Warsh ? Les premiers souffles de récitation passent aussi par l'autre modèle
    if (optsRef.current.lectureAuto && !l.fini && !f && duree >= 1.5) {
      const autre: Riwaya = res.riwaya === 'hafs' ? 'warsh' : 'hafs';
      const deux = await deuxLectures();
      const y = await entendre(audio.subarray(0, SR * 29), res.meta, deux.modeles[autre], autre);
      const ind = indiceRiwaya(res.riwaya === 'hafs' ? { hafs: brutEntendu, warsh: y.entendu } : { hafs: y.entendu, warsh: brutEntendu }, deux.index);
      l.vus += 1;
      if (l.vus >= SOUFFLES_MAX_RIWAYA) l.fini = true;      // les souffles sont vidés plus bas, après la décision
      if (ind) {   // 0 : passage identique dans les deux lectures, pas un indice
        l.cumul += ind; l.n += 1;
        const choix = trancher(l.cumul);
        if (__DEV__) console.log('[salam] lecture', ind.toFixed(3), 'cumul', l.cumul.toFixed(3), '→', choix ?? '?');
        if (choix || l.n >= INDICES_MAX_RIWAYA) l.fini = true;
        if (l.fini && !(choix && choix !== res.riwaya)) l.souffles = [];
        if (choix && choix !== res.riwaya) {
          // le texte de l'autre lecture : on y passe, et ce souffle sera corrigé avec le bon modèle
          const c = chercher(deux.index[choix], y.entendu, 3)[0];
          const so = c ? deux.index[choix].mots[c[1]].mot.verset.s : numeroRef.current;
          // toute la séance repart avec l'autre lecture : la page, les rak‘a et le journal de prière repartent de zéro,
          // et tous les souffles déjà entendus repassent dans l'ordre
          aReprendre.current = { riwaya: choix, souffles: l.souffles }; l.souffles = [];
          fautesPour.current = 0;   // ces fautes vidées ne doivent pas écraser celles gardées de la sourate
          setEtats({}); setFautes({}); setRakaat(0); rakaatRef.current = 0;
          juges.current = new Map();
          apresFatiha.current = true; fatihaFin.current = -1; enAttente.current = null;
          if (journal.current) journal.current = { debut: journal.current.debut, fin: 0, rakaat: 0, formules: {}, salams: [], passages: [], fautes: [] };
          changerLectureSeance(choix);
          setMessage(`Lecture ${choix === 'warsh' ? 'Warsh' : 'Hafs'} reconnue`);
          if (so !== numeroRef.current) optsRef.current.changerSourate?.(so);
          optsRef.current.changerRiwaya?.(choix);
          return;
        }
      }
      if (l.fini) l.souffles = [];
    }
    // en prière, la page reste sur la sourate de l'imam pendant la Fatiha : un souffle de la Fatiha (ou une formule)
    // ressemble vaguement au début de cette sourate. Pendant la Fatiha, on ne cherche pas dans la page, et ailleurs
    // on n'accepte de la page qu'un passage net.
    const dansFatiha = priere && !apresFatiha.current && numero !== 1;
    // fort : le passage ressemble nettement à la page. faible : il ressemble de loin à la suite de ce qui vient
    // d'être récité (fautes d'un apprenant) ; accepté seulement si la position est déjà confirmée par la voix,
    // et si rien d'autre dans le Coran ne ressemble nettement mieux. Sans ça, un passage récité ailleurs était
    // corrigé comme si c'était celui affiché.
    const fort = r.reconnu && !dansFatiha && r.ecart < SUR_MAX;
    const faible = !fort && r.reconnu && !dansFatiha && !priere && ancre.current && r.a >= p.current - 2;
    const local = fort || faible;
    if (f && (!local || f.ecart < (r.reconnu ? r.ecart : 1))) {
      if (f.f === 'taawwudh' && !priere) apresIntro.current = 'taawwudh';
      setVue(FORMULES[f.f].nom); setMessage(priere ? '' : `Entendu : ${FORMULES[f.f].nom}`);
      comprendre(h, { formule: FORMULES[f.f].nom });
      const j = journal.current; if (j && priere) {
        j.formules[FORMULES[f.f].nom] = (j.formules[FORMULES[f.f].nom] ?? 0) + 1;
        const k = Math.max(1, rakaatRef.current);
        if (f.f === 'salam' && j.salams[j.salams.length - 1] !== k) j.salams.push(k);
      }
      return;
    }
    // une rak‘a commence avec le début de la Fatiha (pas la basmala seule, dite avant une sourate au milieu d'une
    // rak‘a), seulement si autre chose a été récité depuis la dernière Fatiha
    const basmala = motsBasmala(sourate(res.coran, 1));
    const nouvelleRakaa = (s: number, a: number, b: number) => ouvreRakaa({ priere, s, a, b, apresFatiha: apresFatiha.current, basmala });
    // le souffle d'avant n'avait pas été reconnu : maintenant qu'on sait où l'on est, on le corrige s'il y mène
    const rattraper = (s: number, tous: MotSourate[], fin: number): { r: Extract<Souffle, { reconnu: true }>; audio: Float32Array }[] => {
      const w = perdu.current; perdu.current = null;
      if (!w || priere) return [];
      const a = justeAvant(tous, fin, w.x.entendu);
      if (a == null) return [];
      for (let k = a; k < fin; k++) if (juges.current.has(`${s}:${k}`)) return [];   // déjà récité et jugé
      const ra = corriger(tous, a, w.x, w.duree, (k) => niveauPour(s, tous, k));
      return ra.reconnu && ra.a >= a && ra.b <= fin ? [{ r: ra, audio: w.audio }] : [];
    };
    const ici_ = (r: Extract<Souffle, { reconnu: true }>) => {
      if (nouvelleRakaa(numero, r.a, r.b)) { setRakaat((k) => k + 1); rakaatRef.current += 1; setEtats({}); setFautes({}); }
      if (!basmalaSeule(numero, r.b, basmala)) apresFatiha.current = numero !== 1;
      // le souffle suivant a levé l'ambiguïté sur place : les souffles en attente, juste avant, sont corrigés aussi
      const att = enAttente.current;
      if (att && !priere) {
        let pos = att.p;
        for (const w of att.souffles) {
          const ra = corriger(motsRef.current, pos, w.x, w.duree, (a) => niveauPour(numero, motsRef.current, a));
          if (!ra.reconnu || ra.b > r.a) break;
          appliquer(ra, w.audio); pos = ra.b;
        }
      }
      for (const w of rattraper(numero, motsRef.current, att ? att.p : r.a)) appliquer(w.r, w.audio);
      appliquer(r, audio); setVue(''); enAttente.current = null;
      // la basmala sur la page de la Fatiha (celle du premier lancement) : c'est peut-être le début d'une autre sourate
      if (libre && basmalaSeule(numero, r.b, basmala)) { ancre.current = false; apresIntro.current = 'basmala'; suppose.current = { s: numero, place: r.b }; }
    };
    const intro = apresIntro.current; apresIntro.current = false;
    // la basmala seule, avant une sourate : elle ne dit pas laquelle. Gardée : c'est peut-être le verset 1 de la Fatiha
    if (!priere && !fort) {
      const pre = preambule(x.entendu);
      if (pre.trouve && pre.reste.length < 4) {
        apresIntro.current = pre.basmala ? 'basmala' : 'taawwudh'; perdu.current = pre.basmala ? { x, audio, duree } : null;
        comprendre(h, { formule: pre.basmala ? 'Basmala' : FORMULES.taawwudh.nom }); setMessage('');
        return;
      }
    }
    // position confirmée, ou texte presque identique à celui de la page. Sinon, on regarde d'abord si un autre passage
    // du Coran ressemble plus : « al-hamdou lillahi rabbi… » n'est pas une faute dans 18:1
    if (fort && r.reconnu && (!libre || (r.ecart < 0.12 && !provisoire))) { ici_(r); return; }
    // ailleurs dans le Coran ? (une autre sourate, ou la Fatiha de la rak‘a suivante)
    const m = toutLeCoran(res);
    // où l'on en était dans le Coran : un passage qui suit est préféré à ses répétitions ailleurs
    const ici = libre && !intro ? m.debutSourate[suppose.current.s] + suppose.current.place : m.debutSourate[numero] + p.current;
    const att = enAttente.current;
    const q = att ? att.entendu + x.entendu : x.entendu;
    const brut = priere ? chercher(m.index, q, 12) : [];
    let c: Lieu | null = null;
    if (priere) { const g = choisir(brut, ici); if (g) c = { ...g, q, attente: !!att, sansPreambule: false }; }
    else c = reperer(m.index, x.entendu, { ici, attente: att?.entendu, debuts: libre ? m.debuts : undefined, basmala: intro === 'basmala' });
    // « ar-rahmani r-rahim » (1:3) est aussi dans la basmala (1:1) : pendant la Fatiha, on préfère la suite logique
    if (dansFatiha && c && fatihaFin.current >= 0) {
      const f0 = m.debutSourate[1], proche = brut.filter(([d, a]) => a >= f0 + fatihaFin.current - 2 && a <= f0 + fatihaFin.current + 6 && d <= c!.d + 0.06)
        .sort((x, y) => x[0] - y[0])[0];
      if (proche) c = { ...c, d: proche[0], a: proche[1], b: proche[2], suite: true, rivaux: 0 };
    }
    if (__DEV__) console.log('[salam] recherche', c && `${m.mots[c.a].mot.verset.s}:${m.mots[c.a].v} écart ${c.d.toFixed(2)} rivaux ${c.rivaux}`);
    // ce qui ressemble à la page ne cède que devant un passage nettement plus ressemblant ailleurs
    if (c && c.d <= surMax(c.q, c.suite) && (!local || provisoire || (c.d + 0.08 < (r.reconnu ? r.ecart : 1) && c.rivaux === 0))) {
      if (c.rivaux > 0 && !(priere && m.mots[c.a].mot.verset.s === 1)) {
        // le même texte revient ailleurs : on ne devine pas, on écoute le souffle suivant avec celui-ci
        const av = c.attente ? att : null;
        if (c.sansPreambule) x = apresPreambule(x) ?? x;
        enAttente.current = (av?.n ?? 0) < 3 ? { entendu: c.q, n: (av?.n ?? 0) + 1, p: av?.p ?? p.current, souffles: [...(av?.souffles ?? []), { x, audio, duree }] } : null;
        apresIntro.current = intro;
        setMessage(priere ? '' : 'Ce passage revient à plusieurs endroits. Continue, je trouve lequel.');
        return;
      }
      enAttente.current = null;
      const gs = m.mots[c.a].mot.verset.s;
      // avec un souffle en attente, ce souffle-ci commence là où finit le précédent
      let debut = c.a;
      const avecAtt = c.attente ? att : null;
      // le souffle en attente n'a pas servi : il venait peut-être juste avant
      if (att && !c.attente) perdu.current = att.souffles[att.souffles.length - 1] ?? null;
      if (c.sansPreambule) x = apresPreambule(x) ?? x;
      if (avecAtt) { const att = avecAtt; const [, b1] = mesurer(m.index, c.a, resserrer(att.entendu)); debut = b1; }
      const tous = sourate(res.coran, gs);
      // les souffles mis en attente sont corrigés eux aussi, dans l'ordre, à partir du début trouvé :
      // sans ça, leurs mots (bien dits) restaient sans couleur et comptaient comme manqués
      const avant: { r: Extract<Souffle, { reconnu: true }>; audio: Float32Array }[] = [];
      if (avecAtt && !priere) {
        const att = avecAtt;
        let pos = c.a - m.debutSourate[gs];
        for (const w of att.souffles) {
          const ra = corriger(tous, pos, w.x, w.duree, (a) => niveauPour(gs, tous, a));
          if (!ra.reconnu) break;
          avant.push({ r: ra, audio: w.audio }); pos = ra.b;
        }
        if (avant.length === att.souffles.length) debut = pos + m.debutSourate[gs];
      }
      const r2 = corriger(tous, debut - m.debutSourate[gs], x, duree, (a) => niveauPour(gs, tous, a));
      if (r2.reconnu) {
        avant.unshift(...rattraper(gs, tous, avant[0]?.r.a ?? r2.a));
        if (nouvelleRakaa(gs, r2.a, r2.b)) { setRakaat((k) => k + 1); rakaatRef.current += 1; }
        if (!basmalaSeule(gs, r2.b, basmala)) {
          apresFatiha.current = gs !== 1;
          if (gs === 1) fatihaFin.current = r2.suivant ?? r2.b;
        }
        setVue('');
        // la Fatiha de chaque rak‘a : la page reste sur la sourate de l'imam, qui reprendra là où il s'est arrêté
        if (priere && gs === 1 && numero !== 1) {
          const fautif = r2.mots.some((m) => !m.ok || m.conseils.length);
          const souffle = `s${Date.now().toString(36)}-${nSouffle.current++}`;
          const uri = ecrireWav(audio, `${souffle}.wav`, SR, fautif ? dossierSouffles() : undefined);
          journaliser(r2, 1, uri, souffle, () => null);
          comprendre(h, { sourate: 1, id: souffle, mots: r2.mots, rakaat: rakaatRef.current });
          setVue('Al-Fatiha');
          return;
        }
        if (gs === numero) {
          // saut dans la même sourate : les marques provisoires s'effacent, ce qui a été jugé garde sa couleur
          setEtats((e) => sansEntendu(e));
          for (const a of avant) appliquer(a.r, a.audio);
          appliquer(r2, audio);
        }
        else { saut.current = { s: gs, r: r2, audio, avant }; optsRef.current.changerSourate?.(gs); }
        return;
      }
    }
    if (local && r.reconnu) { ici_(r); return; }
    // position confirmée, et l'on reprend un peu plus haut sur la page : comme avant
    if (r.reconnu && !priere && ancre.current) { appliquer(r, audio); return; }
    // pas encore d'ancre et rien de net nulle part : on ne colore pas la page au hasard, on attend le souffle suivant
    perdu.current = duree >= 1.5 && !priere ? { x, audio, duree } : null;
    if (duree >= 1.5 && !priere) enAttente.current = null;   // le souffle en attente n'a pas aidé : on repart du suivant
    apresIntro.current = intro;
    setSuit(ancre.current);
    // un souffle court non reconnu (« amine », toux, un mot isolé) ne mérite pas d'alerte
    setMessage((!r.reconnu && r.raison === 'rien entendu') || duree < 1.5 || priere ? '' : 'Je n’ai pas reconnu ce passage. Reprends un peu avant.');
  }, [res, niveauCorrection, numero, mushaf, rakaat, appliquer, journaliser]);

  const traiterSuivi = useCallback(async (audio: Float32Array) => {
    if (!res) return;
    // souffle long (récitation enchaînée) : on n'écoute que la fin, sinon chaque suivi coûte tout le souffle
    const long = audio.length > FENETRE_SUIVI * SR;
    const x = await entendre(long ? audio.subarray(audio.length - FENETRE_SUIVI * SR) : audio.subarray(0, SR * 29), res.meta, res.modele, res.riwaya);
    // en prière, pendant la Fatiha, la page reste sur la sourate de l'imam : le suivi n'y a rien à marquer
    if (optsRef.current.priere && !apresFatiha.current && numeroRef.current !== 1) return;
    let s: { a: number; b: number } | null;
    if (ancre.current) s = long ? suivreFin(motsRef.current, courantRef.current, x) : suivre(motsRef.current, p.current, x);
    else s = null;
    // on ne sait pas encore où l'on est, ou ce qui est dit ne ressemble plus du tout à la page : on cherche partout
    if (!s && (!ancre.current || (!long && !optsRef.current.priere))) {
      // pas encore d'ancre : la page n'est qu'une supposition, on cherche le passage dans tout le Coran et on ne
      // marque que s'il est net et sans rival
      const priere = !!optsRef.current.priere, numero = sourateRef.current;
      if (x.entendu.length < 8 || numero !== numeroRef.current) return;
      // « bismillah… » n'est encore le début de rien, sauf sur la page de la Fatiha
      const pre = !priere && numero !== 1 ? preambule(x.entendu) : null;
      if (pre && (pre.enCours || (pre.trouve && pre.reste.length < 8))) return;
      const m = toutLeCoran(res), deb = m.debutSourate[numero];
      const c = reperer(m.index, x.entendu, { ici: ancre.current ? deb + p.current : m.debutSourate[suppose.current.s] + suppose.current.place, basmala: apresIntro.current === 'basmala',
        attente: enAttente.current?.entendu, debuts: priere ? undefined : m.debuts, enRoute: true, page: [deb, m.debutSourate[numero + 1]] });
      const avant = vise.current; vise.current = null;
      if (!c || c.rivaux > 0) return;
      vise.current = { a: c.a, b: c.b };
      // là où l'on regardait : on allume tout de suite. Ailleurs : net du premier coup, ou deux fois de suite au même endroit ;
      // une page déjà trouvée ne se quitte qu'après confirmation
      const n = resserrer(c.q).length, net = c.d <= 0.2 && n >= 14, encore = !!avant && c.a >= avant.a - 3 && c.a <= avant.b + 6;
      const surPlace = c.suite && c.d <= 0.25 && n >= 9 && !ancre.current && !repere.current && m.mots[c.a].mot.verset.s === numero;
      if (surPlace) { /* rien à confirmer */ } else if (ancre.current ? !(net && encore) : repere.current ? !encore : !(net || (encore && n >= 13 && c.d <= 0.25))) return;
      if (!surPlace) repere.current = true;
      const gs = m.mots[c.a].mot.verset.s;
      if (gs !== numero) {
        // une autre sourate : la page y va tout de suite. En prière, elle attend la fin du souffle (paroles de la prière)
        if (priere) return;
        saut.current = { s: gs, vise: { a: c.a - m.debutSourate[gs], b: c.b - m.debutSourate[gs] } };
        optsRef.current.changerSourate?.(gs);
        return;
      }
      s = { a: c.a - deb, b: c.b - deb };
      if (!priere) setSuit(true);
    }
    if (!s) return;
    setEtats((e) => {
      const n = { ...e };
      for (let k = s.a; k < s.b; k++) if (!n[k]) n[k] = 'entendu';
      return n;
    });
    if (s.b >= plusLoin.current) { recul.current = false; plusLoin.current = s.b; }
    setCourant(s.b);
  }, [res]);

  // une inférence à la fois : les souffles passent avant le suivi, le suivi en retard est abandonné
  const suiviEnAttente = useRef<Float32Array | null>(null);
  const coutSuivi = useRef(0);   // temps de calcul d'un suivi (s), lissé
  const pomper = useCallback(async () => {
    if (occupe.current) return;
    occupe.current = true;
    setFileVide(false);
    try {
      for (;;) {
        const s = file.current.shift();
        // les refs : la boucle peut tourner longtemps, elle doit voir la sourate, la lecture et le mushaf du moment
        if (s) { await traiterSouffleRef.current(s); continue; }
        const v = suiviEnAttente.current;
        if (v) {
          suiviEnAttente.current = null;
          const t0 = Date.now();
          await traiterSuiviRef.current(v);
          coutSuivi.current = 0.7 * coutSuivi.current + 0.3 * ((Date.now() - t0) / 1000);
          continue;
        }
        break;
      }
    } catch (e: any) { console.warn('[salam] erreur', e?.message ?? e); setMessage('Ce passage n’a pas pu être corrigé. Reprends-le.'); }
    occupe.current = false;
    if (!file.current.length) setFileVide(true);
    else setTimeout(() => pomperRef.current(), 0);   // un souffle arrivé pendant la dernière erreur
  }, []);
  const traiterSouffleRef = useRef(traiterSouffle); traiterSouffleRef.current = traiterSouffle;
  const traiterSuiviRef = useRef(traiterSuivi); traiterSuiviRef.current = traiterSuivi;

  pomperRef.current = pomper;
  const decoupe = useRef<Souffles | null>(null);
  if (!decoupe.current) decoupe.current = new Souffles({});
  decoupe.current.ev = {
    niveau: (rms, parle) => { setNiveau(Math.min(1, Math.sqrt(rms) * 4)); if (parle) derniereVoix.current = Date.now(); },
    // un téléphone lent, chaud ou en économie d'énergie suit moins souvent : il garde de quoi corriger la fin du souffle à temps
    suivi: (a) => { decoupe.current!.pas = Math.max(ancre.current ? PAS_SUIVI : PAS_REPERAGE, Math.min(1.5, 2 * coutSuivi.current)); suiviEnAttente.current = a; pomper(); },
    souffle: (a) => { suiviEnAttente.current = null; file.current.push(a); setFileVide(false); pomper(); },
  };

  const { stream } = useAudioStream({
    sampleRate: SR, channels: 1, encoding: 'float32',
    onBuffer: (b) => {
      dernierTampon.current = Date.now();
      const x = new Float32Array(b.data);
      if (reech.current?.source !== b.sampleRate) reech.current = new Reechantillonneur(b.sampleRate);   // micro changé en cours
      decoupe.current!.pousser(reech.current.convertir(x));
    },
  });

  const demarrage = useRef(false);
  /** depart : le mot d'où l'on suppose que la récitation part (le haut de ce qui est affiché). Un mot touché juste
   *  avant (ou la place donnée par un exercice) passe devant. Sans depart, on garde la position. */
  const demarrer = useCallback(async (depart?: number) => {
    if (demarrage.current) return;          // double appui : un seul démarrage
    demarrage.current = true;
    try { await demarrerVraiment(depart); } finally { demarrage.current = false; }
  }, [stream, riwaya, niveauCorrection]);
  const demarrerVraiment = async (depart?: number) => {
    arreterLecture();   // sur Android, le micro entendrait l'imam et l'app le corrigerait
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Salam n’a pas accès au micro', 'Sans le micro, l’app ne peut pas t’écouter. Le son reste sur ton téléphone.', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Ouvrir les réglages', onPress: () => { Linking.openSettings().catch(() => {}); } },
      ]);
      return;
    }
    // relancé juste après « Finir » : les derniers souffles d'avant se corrigent encore et déplaceraient la position
    if (cloture.current) { setMessage('Je finis de corriger ce que tu viens de réciter…'); await cloture.current; }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      reech.current = null;
      dernierTampon.current = Date.now();
      await stream.start();
    } catch (e) {
      console.warn('[salam] micro', e);
      setMessage('Le micro n’a pas démarré. Une autre app l’utilise peut-être : réessaie.');
      return;
    }
    flux.current = true;
    // on ne repart plus de là où la séance d'avant s'était arrêtée : on part de ce que l'on regarde, sans ancre,
    // et la voix dira où l'on est vraiment
    const c = choisi.current; choisi.current = null;
    if (c != null) { p.current = c; setCourant(c); ancrer(true); }
    else if (depart != null) { p.current = Math.max(0, Math.min(depart, motsRef.current.length - 1)); setCourant(p.current); ancrer(false); }
    else ancrer(false);
    setEcoute(true); setMessage(''); setRakaat(0); setVue('');
    apresFatiha.current = true; rakaatRef.current = 0; fatihaFin.current = -1;
    recul.current = false; plusLoin.current = 0; derniereVoix.current = Date.now(); setSouffleur(null); setAlerte(null);
    lecture.current = { cumul: 0, n: 0, vus: 0, fini: false, souffles: [] }; aReprendre.current = null;
    enAttente.current = null; saut.current = null; perdu.current = null; vise.current = null; apresIntro.current = false;
    suppose.current = { s: sourateRef.current, place: p.current };
    if (optsRef.current.lectureAuto) deuxLectures().catch(() => {});   // se charge pendant que l'on commence, pas à la fin du premier souffle
    if (optsRef.current.priere) { setEtats({}); setFautes({}); }   // une prière repart d'une page propre
    juges.current = new Map();
    commencerSeance({ mode: optsRef.current.priere ? 'priere' : 'recitation', riwaya, niveau: String(niveauCorrection), sourate: numeroRef.current });
    journal.current = optsRef.current.priere ? { debut: Date.now(), fin: 0, rakaat: 0, formules: {}, salams: [], passages: [], fautes: [] } : null;
  };

  const retablirRef = useRef(() => {});
  const clore = useCallback(async () => {
    // on attend que les derniers souffles soient compris : ils comptent dans le récap et dans l'historique
    const j = journal.current, id = seanceCourante();
    while (file.current.length || occupe.current) await new Promise((ok) => setTimeout(ok, 200));
    // un passage encore ambigu à l'arrêt (le dernier souffle, « …ad-dallin » seul) : on le juge là où l'on en était,
    // et les marques provisoires du suivi qui n'ont pas été confirmées s'effacent
    const att = enAttente.current; enAttente.current = null;
    // sans ancre, « là où l'on en était » n'est qu'une supposition : on ne colore rien
    if (att && !optsRef.current.priere && ancre.current) {
      let pos = p.current;
      for (const w of att.souffles) {
        const ra = corriger(motsRef.current, pos, w.x, w.duree, (a) => niveauPour(numeroRef.current, motsRef.current, a));
        if (!ra.reconnu) break;
        appliquer(ra, w.audio); pos = ra.b;
      }
    }
    setEtats((e) => sansEntendu(e)); setMessage((m) => (m.startsWith('Ce passage revient') ? '' : m));
    if (journal.current === j) journal.current = null;
    finirSeance(rakaatRef.current, id);
    // fin de la prière : le récap s'affiche, et ses fautes rejoignent celles à reprendre, sourate par sourate
    if (j && (j.fautes.length || j.passages.length)) {
      j.fin = Date.now(); j.rakaat = Math.max(1, rakaatRef.current); j.riwaya = riwayaRef.current;
      const parSourate: Record<number, Record<number, Faute>> = {};
      for (const f of j.fautes) { const { rakaa: _k, s: so, ...ft } = f; (parSourate[so] ??= {})[f.place] = ft; }
      for (const [so, fs] of Object.entries(parSourate)) {
        const n = Number(so), tout = { ...fautesDe(riwaya, n), ...fs };
        garderFautes(riwaya, n, tout);
        if (n === numeroRef.current) {
          setFautes(tout);
          setEtats(Object.fromEntries(Object.values(tout).map((f) => [f.place, f.ok ? 'conseil' : 'faute'])));
        }
      }
      setBilanPriere(j);
    }
    // la page redevient celle des exercices, avec ses fautes gardées : vidée pour la prière, elle les effaçait au souffle suivant
    if (j) { fautesPour.current = 0; retablirRef.current(); }
  }, [riwaya, appliquer, niveauPour]);

  // souffleur : en prière, pendant la sourate (pas la Fatiha ni les formules), un silence de plus de 2,5 s au milieu
  // d'un verset, ou un retour en arrière, montre la suite du texte
  useEffect(() => {
    if (!ecoute || !opts.priere) { setSouffleur(null); return; }
    const t = setInterval(() => {
      const m = motsRef.current, c = courantRef.current;
      const milieu = c > 0 && c < m.length && m[c - 1].v === m[c].v;
      const silence = Date.now() - derniereVoix.current;
      const ok = vueRef.current === '' && apresFatiha.current && numeroRef.current !== 1;
      const v = ok && recul.current ? plusLoin.current : ok && milieu && silence > 2500 ? c : null;
      setSouffleur((x) => (x === v ? x : v));
    }, 400);
    return () => clearInterval(t);
  }, [ecoute, opts.priere]);

  const arreter = useCallback(() => {
    flux.current = false;
    try { stream.stop(); } catch (e) { console.warn('[salam] micro', e); }   // déjà coupé par iOS : la séance se ferme quand même
    decoupe.current!.finir();
    setEcoute(false); setNiveau(0); setEnCloture(true);
    const fin: Promise<void> = clore().catch((e) => console.warn('[salam] fin de séance', e)).finally(() => { if (cloture.current === fin) cloture.current = null; setEnCloture(false); });
    cloture.current = fin;
  }, [stream, clore]);

  // quitter l'app ou verrouiller le téléphone ferme le micro, sauf si l'on a choisi de continuer (iPhone, Réglages). En prière, la
  // séance reste ouverte et reprend au retour
  useEffect(() => {
    if (!ecoute) return;
    const a = AppState.addEventListener('change', (e) => {
      if (continuer() || !flux.current) return;
      if (e === 'active') { reprendreActivite(); return; }
      if (e !== 'background') return;
      if (optsRef.current.priere) { try { stream.stop(); } catch { /* déjà coupé */ } interrompreActivite(); return; }
      arreter(); setMessage('L’écoute s’est arrêtée quand tu as quitté l’app. Touche le micro pour reprendre.');
    });
    return () => a.remove();
  }, [ecoute, arreter, stream]);

  // le micro peut se taire sans prévenir (appel, Siri, app mise de côté). En prière, on le rouvre dès que possible ;
  // sinon la séance se termine et on le dit. Hors prière, deux minutes sans voix arrêtent aussi l'écoute : l'écran
  // reste allumé pendant qu'elle tourne.
  useEffect(() => {
    if (!ecoute) return;
    let relance = false;
    const t = setInterval(async () => {
      if (!flux.current || relance) return;
      const maintenant = Date.now(), cachee = AppState.currentState === 'background';
      // app de côté sans le réglage : le micro est fermé exprès, on ne le rouvre qu'au retour. Avec lui, dix minutes sans voix
      // ferment l'écoute, même en prière : personne ne doit laisser le micro ouvert toute la nuit
      if (cachee && !continuer()) return;
      if (cachee && maintenant - derniereVoix.current > 600000) { arreter(); return; }
      if (maintenant - dernierTampon.current > 4000) {
        if (!optsRef.current.priere) { arreter(); setMessage('Le micro a été coupé (appel, autre app…). Touche le micro pour reprendre.'); return; }
        relance = true;
        try { stream.stop(); } catch { /* déjà coupé */ }
        try { await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }); if (flux.current) await stream.start(); } catch { /* appel en cours : on réessaie */ }
        if (!flux.current) { try { stream.stop(); } catch { /* déjà coupé */ } }   // arrêté pendant la relance
        dernierTampon.current = Date.now(); relance = false;
      } else if (!optsRef.current.priere && maintenant - derniereVoix.current > 120000) {
        arreter(); setMessage('Deux minutes sans voix : l’écoute s’est arrêtée.');
      }
    }, 1000);
    return () => clearInterval(t);
  }, [ecoute, arreter, stream]);

  // un mot touché (ou la place d'un exercice) : on part de là, c'est un choix, pas une supposition
  const allerA = useCallback((place: number) => { p.current = place; setCourant(place); if (ecouteRef.current) ancrer(true); else choisi.current = place; }, []);

  // écouter coupe le micro : en mode enregistrement, iOS joue dans l'écouteur et on n'entend presque rien
  const ecouteRef = useRef(ecoute); ecouteRef.current = ecoute;
  useEffect(() => { avantDeJouer(() => { if (ecouteRef.current) arreter(); }); return () => avantDeJouer(null); }, [arreter]);
  const rejouer = useCallback((uri: string, debut: number, fin: number, vitesse = 1) => { jouer(uri, debut, fin, vitesse).catch(() => setMessage('Ce son n’est plus sur le téléphone.')); }, []);
  const retirer = useCallback((place: number) => {
    setFautes((f) => { const n = { ...f }; delete n[place]; return n; });
    setEtats((e) => ({ ...e, [place]: 'ok' }));
    const cle = `${numeroRef.current}:${place}`; if (juges.current.has(cle)) juges.current.set(cle, 'ok');
    for (const x of suivi.current.values()) x.fautes.delete(place);   // « pas une faute » : ne compte plus pour le niveau
  }, []);

  const effacer = useCallback((a: number, b: number) => {
    const sans = <T,>(o: Record<number, T>) => { const n = { ...o }; for (let i = a; i < b; i++) delete n[i]; return n; };
    // exercice : la page se vide, mais les fautes gardées sur le téléphone ne bougent pas (rien n'est enregistré
    // jusqu'à retablir, qui les remet)
    fautesPour.current = 0;
    setEtats(sans); setFautes(sans);
  }, []);
  const retablir = useCallback(() => {
    if (fautesPour.current) return;
    const t = motsRef.current, g = fautesDe(riwayaRef.current, numeroRef.current);
    const e: Record<number, EtatMot> = {};
    for (const f of Object.values(g)) if (f.place < t.length) e[f.place] = f.ok ? 'conseil' : 'faute';
    setEtats(e); setFautes(g); fautesRef.current = g; fautesPour.current = numeroRef.current;
  }, []);
  retablirRef.current = retablir;

  // développement seulement : lit un WAV 16 bits servi par le Mac et le pousse comme s'il venait du micro
  const simuler = useCallback(async (url: string) => {
    console.log('[salam] simuler', url);
    const buf = await lireClip(url);
    const v = new DataView(buf);
    let o = 12, sr = 16000, ch = 1, debut = 44, n = 0;
    while (o + 8 <= buf.byteLength) {
      const id = String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)), t = v.getUint32(o + 4, true);
      if (id === 'fmt ') { ch = v.getUint16(o + 10, true); sr = v.getUint32(o + 12, true); }
      if (id === 'data') { debut = o + 8; n = Math.floor(t / 2 / ch); break; }
      o += 8 + t + (t & 1);
    }
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = v.getInt16(debut + i * 2 * ch, true) / 32768;
    console.log('[salam] wav', n, 'échantillons à', sr, 'Hz');
    const r = new Reechantillonneur(sr), d = decoupe.current!;
    const c = choisi.current; choisi.current = null;
    if (c != null) { p.current = c; setCourant(c); ancrer(true); } else ancrer(false);
    setEcoute(true); setMessage(''); setRakaat(0); setVue('');
    apresFatiha.current = true; rakaatRef.current = 0; fatihaFin.current = -1;
    recul.current = false; plusLoin.current = 0; derniereVoix.current = Date.now(); setSouffleur(null); setAlerte(null);
    lecture.current = { cumul: 0, n: 0, vus: 0, fini: false, souffles: [] }; aReprendre.current = null;
    enAttente.current = null; saut.current = null; perdu.current = null; vise.current = null; apresIntro.current = false;
    suppose.current = { s: sourateRef.current, place: p.current };
    if (optsRef.current.lectureAuto) deuxLectures().catch(() => {});   // se charge pendant que l'on commence, pas à la fin du premier souffle
    if (optsRef.current.priere) { setEtats({}); setFautes({}); }   // une prière repart d'une page propre
    juges.current = new Map();
    commencerSeance({ mode: optsRef.current.priere ? 'priere' : 'recitation', riwaya, niveau: String(niveauCorrection), sourate: numeroRef.current });
    if (optsRef.current.priere) journal.current = { debut: Date.now(), fin: 0, rakaat: 0, formules: {}, salams: [], passages: [], fautes: [] };
    const pas = Math.round(sr * 0.1), t0 = Date.now();
    console.log('[salam] essai : début');
    for (let i = 0; i < n; i += pas) {
      d.pousser(r.convertir(x.subarray(i, i + pas)));
      await new Promise((ok) => setTimeout(ok, Math.max(0, t0 + (i + pas) / sr * 1000 - Date.now())));   // temps réel : on juge aussi le retard du repérage
    }
    d.pousser(new Float32Array(SR));          // une seconde de silence pour clore le dernier souffle
    d.finir();
    while (file.current.length || occupe.current) await new Promise((ok) => setTimeout(ok, 200));
    setEcoute(false); setNiveau(0); setEnCloture(true);
    await clore().finally(() => setEnCloture(false));
  }, [clore, riwaya, niveauCorrection]);

  return { pret: !!res && mots.length > 0, erreur, recharger: () => setEssai((n) => n + 1), ecoute, fileVide, mushaf, rakaat, formule: vue, bilanPriere, fermerBilan: () => setBilanPriere(null), souffleur, alerte, niveau, mots, etats, fautes, courant, message, demarrer, arreter,
    suit, enCloture, juges: () => juges.current, allerA, rejouer, retirer, effacer, retablir, simuler: ESSAI ? simuler : undefined };
}
