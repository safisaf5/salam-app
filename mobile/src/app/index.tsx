// L'écran principal. Disposition de Tarteel (barre fine, texte sur page blanche, micro en bas), habillage Zellige :
// bascule Hafs / Warsh, fautes rangées en cartes « À reprendre » au-dessus du micro.
import { router } from 'expo-router';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, P, POLICE_CORAN, chiffresArabes, policeDe } from '../theme';
import { useRecitation } from '../lib/recitation';
import { allerA as ouvrirVerset, choisirRiwaya, choisirSourate, cibleDe, noterPlace, oublierCible, useVersionCible, useAffichage, useLignes, useRiwaya, useSourate, useTaille, useTajwid } from '../lib/preferences';
import { colorer, TEINTES, type Couleur } from '../moteur/tajwid';
import { FeuilleTajwid } from '../composants/FeuilleTajwid';
import { NB_VERSETS_WARSH, versetHafs, versetWarsh } from '../donnees/warsh';
import { BandeauSourate } from '../composants/BandeauSourate';
import { bordsTexte } from '../composants/bords';
import { ecrireMot } from '../composants/ecriture';
import { ecrire, policePrete, usePolicesTexte } from '../lib/polices';
import { Livre, pageV2, pageWarsh, POLICE_LIVRE, useMushafWarsh, versQPC, waqf } from '../composants/Livre';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { FeuilleFaute } from '../composants/FeuilleFaute';
import { RecapPriere } from '../composants/RecapPriere';
import { donnerAvis, useAvis } from '../lib/retours';
import { etatUnite, uniteDe, unites, useVersionProgression } from '../lib/progression';
import { titreNiveau } from '../moteur/niveaux';
import { LignePhonetique } from '../composants/Phonetique';
import { useProposerGarder, useGarderFautes, useLectureAuto, useNiveau, useReprise, useTheme } from '../lib/preferences';
import { Chevron, Menu, Micro, Reglages } from '../composants/icones';
import type { MotSourate } from '../moteur/direct';
import type { Faute } from '../lib/recitation';
import * as Notifications from 'expo-notifications';
import { ecouterExercice, prendreExercice, type Exercice } from '../lib/exercices';
import { useATrier } from '../lib/aTrier';
import { Bulle, type FinSeance } from '../composants/Bulle';
import { ECARTS, ecouterParCoeur, enregistrer, prendreParCoeur } from '../lib/revisions';
import { habitude } from '../lib/habitude';
import { Entrainement } from '../composants/Entrainement';
import { PastillesRecit } from '../composants/Recits';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useMotLu } from '../lib/lecture';
import { traductionDe } from '../lib/traduction';
import { LecteurFlottant } from '../composants/Lecteur';
import { FeuilleTafsir } from '../composants/FeuilleTafsir';
import { FeuilleVerset } from '../composants/FeuilleVerset';
import { OR, orTexte } from '../composants/Marge';
import { SERVEUR_ESSAI } from '../lib/essai';
import { marqueDe, useMarques } from '../lib/notes';
import { useReglageTafsir } from '../lib/tafsir';

const SOURATES: { n: number; nom: string; ar: string; versets: number }[] = require('../donnees/sourates.json');
type Bloc = { cle: string; s: number; titre?: true; versets: { v: number; debut: number; mots: MotSourate[] }[] };
const MOTS_PAR_BLOC = 110;
// mot caché en mode par cœur : à peine une ombre, on devine la place des mots sans pouvoir les lire
// couleurs qui suivent le thème (C est modifié en place quand on change de thème)
const cache = () => (C.sombre ? C.fondDoux : '#f2f4f8');
const surligne = () => (C.sombre ? C.fondDoux : '#eef2f9');   // verset en cours de récitation, comme le gris de Tarteel
const VISIBILITE = { viewAreaCoveragePercentThreshold: 40 };  // FlatList refuse qu'il change d'un rendu à l'autre
// espace entre deux mots : l'espace d'Amiri est large, et la justification l'étire encore ; un espace d'un quart de cadratin serre le texte comme un mushaf imprimé
const ESPACE = '\u2005';
const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

// iOS 26 et plus : la barre du bas flotte en verre (Liquid Glass) au-dessus du texte qui défile ; sinon, barre pleine
const VERRE = isLiquidGlassAvailable();
const BARRE = 84;   // hauteur de la barre du bas (sans la zone de l'indicateur d'accueil)

function Pastille({ children, actif, onPress, a11y }: { children: string; actif: boolean; onPress: () => void; a11y: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: actif }} accessibilityLabel={a11y}
      style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', borderWidth: 1.5,
        borderColor: actif ? C.cobalt : C.trait, backgroundColor: actif ? C.cobaltClair : VERRE ? 'transparent' : C.fond }}>
      <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 14, color: actif ? C.cobalt : C.doux }}>{actif ? `✓ ${children}` : children}</Text>
    </Pressable>
  );
}

let notifTraitee = '';
let accueilOuvert = false;   // l'accueil du premier lancement est déjà demandé   // identifiant de la dernière notification déjà ouverte
export default function Lecteur() {
  const theme = useTheme();   // couleurs du thème (C modifié en place) : l'écran se redessine quand il change
  const insets = useSafeAreaInsets();
  const numero = useSourate();
  const niveau = useNiveau();
  const taille = useTaille();
  const { width, height } = useWindowDimensions();
  const [hautBarre, setHautBarre] = useState(0);
  const paysage = width > height;
  const riwaya = useRiwaya();
  // Livre : mushaf de Médine en Hafs, mushaf Warsh du Complexe en Warsh (src/composants/Livre.tsx)
  const choix = useAffichage();
  const affichage = choix;
  const parVerset = affichage === 'versets' || affichage === 'traduction';
  const lignes = useLignes();
  const police = policeDe(riwaya);
  // Hafs : police du Complexe du roi Fahd (celle des mushafs de Médine), serrée ; son espace est étroit, on le garde
  const complexe = riwaya === 'hafs';
  const sep = complexe ? ' ' : ESPACE;
  // un mot par boîte (Hafs et Warsh) : la justification d'iOS d'un texte d'un seul tenant efface la dernière voyelle de
  // chaque ligne (soukoun de تَفْعَلُواْ, وَأَنتُمْ en fin de ligne en Warsh)
  const boites = riwaya === 'hafs' || riwaya === 'warsh';
  const tajwid = useTajwid();
  const policesTexte = usePolicesTexte();   // hors ligne au premier lancement : la liste est refaite quand elles arrivent
  const versionCible = useVersionCible();
  const motLu = useMotLu();   // mot que récite l'imam pendant une écoute, « s:v:k »
  const [tajwidOuvert, setTajwidOuvert] = useState<{ t: string; c: Couleur | null }[] | null>(null);
  // tafsir : appui long sur un mot ou toucher le numéro du verset
  const tafsirActif = useReglageTafsir().actif;
  // un verset touché (son numéro, ou un appui long sur un mot) : traduction, signet, note, écoute, tafsir
  useMarques();
  const [verset, setVerset] = useState<{ s: number; v: number } | null>(null);
  const numero_ = (s: number, v: number) => (marqueDe(riwaya, s, v) ? orTexte() : C.cobalt);   // marqué : numéro en or
  const [tafsir, setTafsir] = useState<{ s: number; v: number } | null>(null);
  const [priere, setPriere] = useState(false);
  const reprise = useReprise();   // Tarawih : là où l'imam s'est arrêté la dernière fois
  // le verset est numéroté dans la lecture de cette prière : converti si l'autre est ouverte
  const vReprise = !reprise ? 0 : !reprise.riwaya || reprise.riwaya === riwaya ? reprise.v
    : riwaya === 'warsh' ? versetWarsh(reprise.s, reprise.v) : versetHafs(reprise.s, reprise.v);
  // imam : « écran noir » enregistre la prière sans rien montrer (récap à la fin) ; sinon il lit avec le texte
  const [ecranNoir, setEcranNoir] = useState(false);
  const derniereTouche = useRef(0);
  // par cœur : le texte est caché, chaque mot apparaît quand il est récité ; toucher un mot caché le montre (indice)
  const [parCoeur, setParCoeur] = useState(false);
  const [indices, setIndices] = useState<Set<number>>(new Set());
  // S'entraîner (écouter puis réciter, continue le verset) : l'exercice choisit lui-même les mots visibles
  const [entrainement, setEntrainement] = useState(false);
  const [exercice, setExercice] = useState<Exercice>('menu');
  // hauteur des cartes posées au-dessus de la barre (exercice, bilan) : la fin de la sourate doit pouvoir remonter au-dessus
  const [hautPanneaux, setHautPanneaux] = useState(0);
  const enExercice = useRef(false); enExercice.current = entrainement;
  useEffect(() => { if (!enExercice.current) setIndices(new Set()); }, [numero, parCoeur]);
  useEffect(() => { setEntrainement(false); }, [numero]);
  const cacherTexte = (vis: Set<number> | null) => { if (vis) { setParCoeur(true); setIndices(vis); } else { setParCoeur(false); setIndices(new Set()); } };
  // sourate ouverte depuis un rappel de révision : on passe en par cœur
  useEffect(() => { if (prendreParCoeur()) setParCoeur(true); }, [numero]);
  // exercice ouvert depuis les astuces de mémorisation
  const prendre = () => { const e = prendreExercice(); if (e) { setPriere(false); setExercice(e); setEntrainement(true); } };
  useEffect(() => { prendre(); }, [numero]);
  useEffect(() => { ecouterExercice(prendre); return () => ecouterExercice(null); }, []);
  useEffect(() => { ecouterParCoeur(() => { if (prendreParCoeur()) { setEntrainement(false); setParCoeur(true); } }); return () => ecouterParCoeur(null); }, []);
  useEffect(() => {
    const ouvrir = (rep: Notifications.NotificationResponse | null) => {
      // la dernière notification touchée reste connue d'iOS : ne pas la rejouer à chaque remontage de l'écran
      const id = rep?.notification.request.identifier;
      if (!id || id === notifTraitee) return;
      notifTraitee = id;
      const so = rep?.notification.request.content.data?.s;
      if (typeof so === 'number') { setParCoeur(true); choisirSourate(so); }
    };
    Notifications.getLastNotificationResponseAsync().then(ouvrir);
    const abo = Notifications.addNotificationResponseReceivedListener(ouvrir);
    return () => abo.remove();
  }, []);
  // premier lancement : les quelques écrans d'accueil
  // une seule fois par lancement : l'effet peut se relancer (rendu double en développement, écran remonté) et empilerait
  // plusieurs accueils, dont le premier réapparaîtrait après « Réciter Al-Fatiha »
  useEffect(() => {
    if (habitude().accueilFait || accueilOuvert) return;
    accueilOuvert = true;
    let parti = false;
    const t = setTimeout(() => { parti = true; router.push('/accueil'); }, 300);
    return () => { clearTimeout(t); if (!parti) accueilOuvert = false; };   // déjà ouvert : ne pas le rouvrir
  }, []);
  const garderFautes = useGarderFautes();
  const lectureAuto = useLectureAuto();
  const proposerGarder = useProposerGarder();
  const s = useRecitation(numero, niveau, { priere, changerSourate: choisirSourate, riwaya, garderFautes, lectureAuto, changerRiwaya: choisirRiwaya, proposerGarder });
  // fin d'une séance par cœur : la sourate est notée et revient selon la courbe de l'oubli
  // seulement une fois le dernier souffle corrigé, sur tout ce qui a été jugé pendant la séance
  const seance = useRef(false);
  useEffect(() => {
    if (s.ecoute) { seance.current = parCoeur && !priere && !enExercice.current; return; }
    if (!s.enCloture && seance.current) {
      seance.current = false;
      const dits = [...s.juges()].filter(([k]) => k.startsWith(`${numero}:`));
      const c = enregistrer(numero, dits.length, dits.filter(([, e]) => e === 'faute').length + indices.size);
      if (c) setBilan(`Par cœur noté ${c.note}/5 · prochaine révision ${c.etape === 0 ? 'demain' : `dans ${ECARTS[c.etape]} jours`}`);
    }
  }, [s.ecoute, s.enCloture]);
  const [bilan, setBilan] = useState('');
  // fin d'une récitation : ce qui a été bien dit, montré dans la bulle seulement si on la touche
  const seanceOuverte = useRef(false);
  const [finSeance, setFinSeance] = useState<FinSeance | null>(null);
  useEffect(() => {
    if (priere || enExercice.current) return;
    if (s.ecoute) { seanceOuverte.current = true; setFinSeance(null); return; }
    if (!seanceOuverte.current || s.enCloture) return;
    seanceOuverte.current = false;
    const nouveaux = [...s.juges().values()];
    if (nouveaux.length < 3) return;
    const justes = nouveaux.filter((e) => e === 'ok').length, nf = nouveaux.filter((e) => e === 'faute').length, nc = nouveaux.filter((e) => e === 'conseil').length;
    setFinSeance({ justes, fautes: nf, conseils: nc });
  }, [s.ecoute, s.enCloture]);
  useEffect(() => { if (!bilan) return; const t = setTimeout(() => setBilan(''), 5000); return () => clearTimeout(t); }, [bilan]);
  const [ouverte, setOuverte] = useState<number | null>(null);
  // autre sourate ou autre lecture : le bilan et la feuille de faute de la précédente ne restent pas
  useEffect(() => { setFinSeance(null); setOuverte(null); }, [numero, riwaya]);
  const liste = useRef<FlatList>(null);
  const decalage = useRef(0);                                         // défilement actuel de la liste
  const texteRefs = useRef<Record<string, any>>({});          // paragraphe arabe de chaque bloc
  const mises = useRef<Record<string, { y: number; n: number }[]>>({});
  const positions = useRef<Record<string, Record<number, number>>>({});   // police du Complexe : hauteur de chaque mot dans son bloc  // ses lignes : hauteur et nombre de caractères
  const info = SOURATES[numero - 1];
  const nbVersets = s.mots.length ? s.mots[s.mots.length - 1].v : info.versets;  // Warsh ne compte pas comme Hafs

  // En Hafs, le texte défile sur tout le Coran d'un seul tenant (les mots sont repérés par leur place dans le mushaf) ;
  // en Warsh, sourate par sourate. La sourate en cours est celle qu'on voit à l'écran.
  const tout = !!s.mushaf && choix !== 'livre';
  const debutS = s.mushaf ? s.mushaf.debutSourate[numero] : 0;
  const base = tout ? debutS : 0;                      // place dans la sourate = place affichée - base
  const blocs = useMemo(() => {
    const src = tout ? s.mushaf!.mots : s.mots;
    const out: Bloc[] = [];
    let n = 0, sc = 0, vc = -1;
    src.forEach((m, g) => {
      const so = m.mot.verset.s;
      if (so !== sc) { sc = so; vc = -1; out.push({ cle: `t${so}`, s: so, titre: true, versets: [] }); n = 0; }
      if (m.v !== vc) {
        vc = m.v;
        const dernier = out[out.length - 1];
        if (dernier.titre || parVerset || n >= MOTS_PAR_BLOC) { out.push({ cle: `${so}:${m.v}`, s: so, versets: [] }); n = 0; }
        out[out.length - 1].versets.push({ v: m.v, debut: g, mots: [] });
      }
      const b = out[out.length - 1]; b.versets[b.versets.length - 1].mots.push(m); n++;
    });
    return out;
  }, [tout, tout ? s.mushaf : s.mots, parVerset]);
  const indexDe = (so: number, v?: number) => blocs.findIndex((b) => b.s === so && (v == null ? b.titre : b.versets.some((x) => x.v === v)));
  /** couleur d'un mot (place dans la sourate) : faute, conseil, bien dit, caché (par cœur), en cours */
  const styleMot = (place: number) => {
    const e = s.etats[place];
    const courant = s.ecoute && s.suit && place === s.courant;
    // prière : le souffleur dore les mots qui suivent, la faute du moment est surlignée en rouge
    if (s.souffleur != null && place >= s.souffleur && place < s.souffleur + 4) return { color: C.encre, backgroundColor: C.sombre ? C.conseilFond : '#ffe08a' };
    if (s.alerte === place) return { color: C.faute, backgroundColor: C.fauteFond, textDecorationLine: 'underline' as const };
    if (!e && parCoeur && !indices.has(place)) return { color: cache(), backgroundColor: courant ? C.cobaltClair : undefined };
    // le fond suit la voix même sur un mot déjà jugé : sans lui, relire un passage déjà en bleu ne montrait plus rien
    const fond = courant ? C.cobaltClair : !parCoeur && s.ecoute && s.suit && s.mots[place]?.v === versetCourant ? surligne() : null;
    const f = fond ? { backgroundColor: fond } : null;
    return e === 'faute' ? { color: C.faute, textDecorationLine: 'underline' as const, ...f }
      : e === 'conseil' ? { color: C.conseilTexte, ...f }   // pas de pointillés : sur iOS ils débordent sur les mots voisins
      : e === 'ok' || e === 'entendu' ? { color: C.cobalt, ...f } : f;
  };
  const toucherMot = (place: number) => {
    const i = fautes.findIndex((f) => f.place === place);
    if (i >= 0) setOuverte(i);
    else if (parCoeur && !s.etats[place] && !indices.has(place)) setIndices((x) => new Set(x).add(place));
    else {
      // mot coloré par le tajwid : on explique la couleur (sans couper l'écoute)
      const m = s.mots[place];
      const signe = m ? waqf(m.mot.verset.s, m.mot.verset.v, m.mot.k, m.mot.verset.r) : '';
      const t = m ? (complexe ? versQPC(m.mot.verset.t[m.mot.k]) : m.mot.verset.t[m.mot.k]) : '';
      const parts = tajwid && m ? colorer(m.mot.verset, m.mot.k, t) : null;
      if (!s.ecoute && (parts?.some((x) => x.c) || signe)) setTajwidOuvert([...(parts ?? [{ t, c: null }]), ...(signe ? [{ t: signe, c: null }] : [])]);
      else s.allerA(place);
    }
  };
  // Livre : les pages couvrent tout le Coran ; un mot y est repéré par sa place globale (Mushaf.mots)
  // en Warsh, le Livre a son propre Coran entier (mushaf Warsh) ; debutL : place du 1er mot de la sourate dans ce Coran
  const mushafWarsh = useMushafWarsh(riwaya === 'warsh' && choix === 'livre' && !!s.mots.length);
  const mushafLivre = riwaya === 'warsh' ? mushafWarsh : s.mushaf;
  const debutL = mushafLivre ? mushafLivre.debutSourate[numero] : 0;
  const livre = affichage === 'livre' && !!mushafLivre;
  const [pageLivre, setPageLivre] = useState(1);
  // sans les couleurs du tajwid, le Livre suit l'édition 1421 (polices QCF), dont 25 pages commencent quelques mots plus loin
  const pageDe = (pl: number) => (riwaya === 'warsh' ? pageWarsh(pl) : pageV2(pl));
  useEffect(() => {
    const m = mushafLivre; if (!m) return;
    const [pa, pb] = m.bornesPage(pageLivre);
    if (pb <= m.debutSourate[numero] || pa >= m.debutSourate[numero + 1]) setPageLivre(pageDe(m.place(numero, versetVu)));
  }, [numero, mushafLivre]);
  // sourate finie, la place passe après le dernier mot : on reste sur sa page, sinon le Livre saute à la sourate suivante
  useEffect(() => { if (mushafLivre && s.ecoute) setPageLivre(pageDe(debutL + Math.max(0, Math.min(s.courant, s.mots.length - 1)))); }, [s.courant, s.ecoute]);
  const tournerPage = (p: number) => {
    const m = mushafLivre!; const [pa, pb] = m.bornesPage(p);
    setPageLivre(p);
    const deb = m.debutSourate[numero], fin = m.debutSourate[numero + 1];
    // autre sourate : son verset en haut de la page, sinon le Livre revient au début de la sourate
    if (pb <= deb || pa >= fin) { setVersetVu(m.mots[pa].v); choisirSourate(m.mots[pa].mot.verset.s); }
    else setVersetVu(m.mots[Math.max(pa, deb)].v);
  };
  const versetCourant = s.mots[Math.min(s.courant, s.mots.length - 1)]?.v ?? 1;
  const [versetVu, setVersetVu] = useState(() => cibleDe(numero) ?? 1);
  // l'app se rouvre au dernier verset lu
  const vPlace = s.ecoute && s.suit ? versetCourant : versetVu;
  useEffect(() => {
    if (!s.mots.length || priere) return;
    const t = setTimeout(() => noterPlace(numero, vPlace), 800);
    return () => clearTimeout(t);
  }, [numero, vPlace, riwaya, priere, !s.mots.length]);
  // niveau du passage affiché (progression) ou niveau fixe, montré sous le nom de la sourate
  useVersionProgression();
  const ici = priere ? null : niveau !== 'auto' ? titreNiveau(niveau) : (() => {
    if (!s.mots.length) return null;
    const v = s.ecoute ? versetCourant : versetVu;
    const place = s.ecoute ? s.courant : Math.max(0, s.mots.findIndex((m) => m.v === v));
    const e = etatUnite(riwaya, uniteDe(unites(numero, s.mots, s.mushaf), place).cle);
    return e.maitrise ? 'Maîtrisé' : `Niveau ${e.niveau} · ${titreNiveau(e.niveau)}`;
  })();
  const reperes = s.mushaf ? (() => {
    const v = s.ecoute ? versetCourant : versetVu, pl = s.mushaf.place(numero, v);
    return `Page ${pageDe(pl)} | Juz ${s.mushaf.juzDe(pl)} | Hizb ${s.mushaf.hizbDe(pl)} | ${numero}:${v}`;
  })() : '';
  // défilement : la sourate visible devient la sourate en cours (sauf pendant l'écoute, où c'est la voix qui mène)
  const parDefilement = useRef(false);
  const visee = useRef<number | null>(null);
  // la liste commence à une sourate (debut) et s'allonge vers le haut quand on remonte : un saut lointain
  // repart simplement de la sourate visée, sans traverser des milliers de blocs de hauteur inconnue
  const [debut, setDebut] = useState(0);
  const affiches = useMemo(() => blocs.slice(debut), [blocs, debut]);
  const titreDe = (so: number) => Math.max(0, indexDe(so));
  // loin dans une longue sourate, viser un bloc jamais mesuré tombe à côté (2:255 s'arrêtait à 2:235) : la liste part
  // alors du bloc voulu, et s'allonge vers le haut quand on remonte
  const departDe = (i: number, so: number) => (i - titreDe(so) > 4 ? i : titreDe(so));
  const sauter = (i: number, so: number) => {
    const t = departDe(i, so);
    visee.current = so; essais.current = 0; glisse.current = false;
    setDebut(t);
    setTimeout(() => {
      if (i - t <= 0) liste.current?.scrollToOffset({ offset: 0, animated: false });
      else liste.current?.scrollToIndex({ index: i - t, viewPosition: 0, animated: false });
    }, 80);
  };
  const verrou = useRef(false);
  const glisse = useRef(false);   // on n'allonge la liste vers le haut que si l'utilisateur remonte lui-même
  const remonter = () => {
    if (debut <= 0 || !glisse.current || visee.current != null || verrou.current) return;
    verrou.current = true; setTimeout(() => { verrou.current = false; }, 700);
    setDebut(titreDe(blocs[debut - 1]?.s ?? 1));   // une sourate de plus au-dessus
  };
  const vu = useRef({ numero, ecoute: s.ecoute }); vu.current = { numero, ecoute: s.ecoute };
  const dernierAffiche = useRef(0); dernierAffiche.current = affiches.length - 1;
  const visibles = useRef(({ viewableItems }: any) => {
    if (cibleDe(vu.current.numero) != null) return;   // un verset va être ouvert : ce qu'on voit d'ici là ne compte pas
    let b: Bloc | undefined = viewableItems.find((x: any) => !x.item.titre)?.item ?? viewableItems[0]?.item;
    if (!b) return;
    // An-Nas (ou une autre sourate courte de la fin) choisie : en butée, la fin de la sourate d'avant reste en haut ;
    // on garde la sourate visée tant qu'elle est à l'écran
    const enBas = viewableItems.some((x: any) => x.index === dernierAffiche.current);
    if (enBas && b.s !== vu.current.numero) b = viewableItems.find((x: any) => x.item.s === vu.current.numero && !x.item.titre)?.item ?? b;
    if (!b) return;
    // pendant un saut vers une sourate lointaine, la liste traverse d'autres sourates : on attend d'être arrivé
    if (visee.current != null) { if (b.s === visee.current) visee.current = null; else return; }
    if (b.s !== vu.current.numero) { if (!vu.current.ecoute) { parDefilement.current = true; choisirSourate(b.s); } return; }
    if (b.versets.length > 1) { clearTimeout(attenteHaut.current); attenteHaut.current = setTimeout(() => lireHaut.current(), 120); }
    else if (b.versets[0]) setVersetVu(b.versets[0].v);
  }).current;
  // texte continu : un bloc contient plusieurs versets. Le verset « vu » est le premier qui commence sous la barre du haut,
  // et l'ouverture d'un verset l'amène exactement là (positions des mots dans leur bloc, gardées par onLayout).
  const attenteHaut = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lireHaut = useRef(() => {});
  const cadre = (f: (y: number) => void) => (liste.current as any)?.getNativeScrollRef?.()?.measureInWindow?.((_x: number, y: number) => f(y + (paysage ? hautBarre : 0)));
  lireHaut.current = () => {
    if (!boites || parVerset || affichage === 'livre' || visee.current != null) return;
    cadre((haut) => {
      let trouve = false;
      for (const b of blocs) {
        const vue = !b.titre && b.s === numero ? texteRefs.current[b.cle] : null, pos = positions.current[b.cle];
        if (!vue || !pos) continue;
        vue.measureInWindow((_x: number, y: number, _l: number, h: number) => {
          if (trouve || y + h <= haut + 4 || y > haut + 700) return;
          const v = b.versets.find((x) => pos[x.debut] !== undefined && y + pos[x.debut] >= haut - taille * 0.6);
          if (v) { trouve = true; setVersetVu(v.v); }
        });
      }
    });
  };
  /** amène le début du verset v en haut de l'écran, une fois son bloc affiché */
  const caler = (so: number, v: number) => [350, 800, 1400].forEach((ms) => setTimeout(() => {
    if (glisse.current || vu.current.ecoute || vu.current.numero !== so) return;      // l'utilisateur a déjà bougé
    const b = blocs[indexDe(so, v)], x = b?.versets.find((k) => k.v === v);
    const vue = b && texteRefs.current[b.cle], dy = x && positions.current[b.cle]?.[x.debut];
    if (!vue || dy === undefined) return;
    cadre((haut) => vue.measureInWindow((_x: number, y: number) => {
      const ecart = y + dy - haut - 4;
      if (Math.abs(ecart) > 6) liste.current?.scrollToOffset({ offset: Math.max(0, decalage.current + ecart), animated: false });
      setVersetVu(v);
    }));
  }, ms));
  useEffect(() => {
    // l'écran ne se verrouille pas pendant l'écoute : iOS couperait le micro au milieu de la récitation
    if (s.ecoute) activateKeepAwakeAsync('ecoute').catch(() => {}); else deactivateKeepAwake('ecoute').catch(() => {});
  }, [s.ecoute]);
  const fautes = useMemo(() => Object.values(s.fautes).sort((a, b) => a.place - b.place), [s.fautes]);
  const avis = useAvis();
  // une faute se ferme de deux façons ; dans les deux cas l'avis est gardé (avec le son) pour améliorer la correction
  const corrige = (f: Faute) => { donnerAvis(f, 'faute', { sourate: numero, niveau: String(niveau), riwaya }); s.retirer(f.place); };
  const pasFaute = (f: Faute) => { donnerAvis(f, 'pas_faute', { sourate: numero, niveau: String(niveau), riwaya }); s.retirer(f.place); };
  const motsAutour = (f: Faute) => {
    const t = (a: number, b: number) => s.mots.slice(Math.max(0, a), Math.max(0, b)).map((m) => m.mot.verset.t[m.mot.k]).join(' ');
    return { avant: t(f.place - 3, f.place), apres: t(f.place + 1, f.place + 4) };
  };

  // pendant la récitation, la ligne du mot en cours remonte vers le haut de l'écran (à 18 % de la hauteur) :
  // on n'a jamais à tourner la page. Position de la ligne : lignes du paragraphe (onTextLayout) + place du mot dans le texte.
  const derniereLigne = useRef('');
  useEffect(() => {
    if (!s.ecoute || affichage === 'livre') return;
    const i = indexDe(numero, versetCourant);
    if (i < 0) return;
    if (i < debut) { sauter(i, numero); return; }
    const bloc = blocs[i], txt = texteRefs.current[bloc.cle], lignesBloc = mises.current[bloc.cle];
    const vue = (liste.current as any)?.getNativeScrollRef?.();
    const yMot = boites ? positions.current[bloc.cle]?.[s.courant + base] : undefined;
    if (txt && vue && yMot !== undefined) {
      const cle = `${bloc.cle}/${yMot}`;
      if (cle === derniereLigne.current) return;
      derniereLigne.current = cle;
      vue.measureInWindow((_lx: number, ly: number, _lw: number, lh: number) => {
        txt.measureInWindow((_x: number, y: number) => {
          const ecart = y + yMot - (ly + lh * 0.18);
          if (Math.abs(ecart) > 8) liste.current?.scrollToOffset({ offset: Math.max(0, decalage.current + ecart), animated: true });
        });
      });
      return;
    }
    if (!txt || !lignesBloc || !vue) { liste.current?.scrollToIndex({ index: i - debut, viewPosition: 0.18, animated: true }); return; }
    // rang du mot dans le texte du paragraphe, écrit exactement comme à l'affichage
    const place = s.courant + base;
    let n = 0;
    for (const item of bloc.versets) {
      for (const [j, m] of item.mots.entries()) {
        if (item.debut + j >= place) { n += 0; break; }
        n += (complexe ? versQPC(m.mot.verset.t[m.mot.k]) : m.mot.verset.t[m.mot.k]).length + waqf(m.mot.verset.s, m.mot.verset.v, m.mot.k, m.mot.verset.r).length + 1;
      }
      if (item.debut + item.mots.length > place) break;
      if (!parVerset) n += 1 + chiffresArabes(item.v).length + sep.length;
    }
    let k = 0, cumul = 0;
    while (k < lignesBloc.length - 1 && cumul + lignesBloc[k].n <= n) { cumul += lignesBloc[k].n; k++; }
    const cle = `${bloc.cle}/${k}`;
    if (cle === derniereLigne.current) return;
    derniereLigne.current = cle;
    const ligneY = lignesBloc[k].y;
    vue.measureInWindow((_lx: number, ly: number, _lw: number, lh: number) => {
      txt.measureInWindow((_x: number, y: number) => {
        const ecart = y + ligneY - (ly + lh * 0.18);
        if (Math.abs(ecart) > 8) liste.current?.scrollToOffset({ offset: Math.max(0, decalage.current + ecart), animated: true });
      });
    });
  }, [s.courant, versetCourant, s.ecoute, blocs]);
  // autre mise en page (Livre, Texte, Traduction) : la liste est refaite, on reste au verset que l'on lisait
  const miseAvant = useRef(affichage);
  useEffect(() => {
    if (miseAvant.current === affichage) return;
    miseAvant.current = affichage;
    if (versetVu > 1) ouvrirVerset(numero, versetVu);
  }, [affichage]);
  // sourate choisie dans le menu (pas en défilant) : y aller
  useEffect(() => {
    if (parDefilement.current) { parDefilement.current = false; return; }
    if (cibleDe(numero) != null) return;
    const i = indexDe(numero);
    if (i >= 0) sauter(i, numero);
  }, [numero, blocs.length]);
  // ouverture depuis la liste des juz / hizb : aller au verset demandé dès que ses mots sont là
  useEffect(() => {
    const v = cibleDe(numero);
    if (v == null) return;
    if (riwaya === 'hafs' && !s.mushaf) return;   // au lancement, la liste est refaite quand tout le Coran est prêt : on attend
    const i = indexDe(numero, v);
    if (i < 0) return;
    oublierCible(); setVersetVu(v);
    if (mushafLivre) setPageLivre(pageDe(mushafLivre.place(numero, v)));
    sauter(i, numero);
    if (boites && !parVerset) caler(numero, v);
  }, [blocs, numero, versionCible]);
  const essais = useRef(0);

  // un message passe quelques secondes puis s'en va ; un problème de micro reste jusqu'à la récitation suivante
  const message = bilan || s.message;
  const [messageVu, setMessageVu] = useState('');
  useEffect(() => {
    setMessageVu(message);
    if (!message || /micro/i.test(message)) return;
    const t = setTimeout(() => setMessageVu(''), 7000);
    return () => clearTimeout(t);
  }, [message]);
  // versets réussis mis de côté : ceux de cette lecture qui attendent d'être réécoutés
  const attente = useATrier();
  const neufs = attente.filter((x) => x.riwaya === riwaya).length;

  // à l'horizontale, seul le texte du Coran reste : les barres du haut et du bas apparaissent d'un toucher sur le texte
  // et repartent dès qu'on fait défiler
  const [barres, setBarres] = useState(true);
  const fondu = useRef(new Animated.Value(1)).current;
  useEffect(() => { setBarres(true); }, [paysage]);
  const montrer = !paysage || barres || s.ecoute && priere;
  useEffect(() => { Animated.timing(fondu, { toValue: montrer ? 1 : 0, duration: 180, useNativeDriver: true }).start(); }, [montrer]);
  const cacherBarres = () => { if (paysage) setBarres(false); };
  const basculerBarres = () => { if (paysage) setBarres((x) => !x); };
  const flottante = paysage ? { position: 'absolute' as const, left: 0, right: 0, zIndex: 10, opacity: fondu } : null;
  // en tournant le téléphone, le texte se remet en lignes à la nouvelle largeur : le même décalage en pixels tombe
  // ailleurs, et la sourate vue pouvait changer. On revient au verset vu avant de tourner (pendant l'écoute,
  // le défilement suit la voix et se recale sur la ligne du mot en cours).
  const tourne = useRef(paysage);
  useEffect(() => {
    if (tourne.current === paysage) return;
    tourne.current = paysage;
    derniereLigne.current = '';
    if (affichage === 'livre' || s.ecoute) return;
    const i = indexDe(numero, versetVu);
    if (i < 0) return;
    sauter(i, numero);
    // texte continu : revenir au verset lui-même, pas au début de son bloc (2:255 devenait 2:253 en tournant le téléphone)
    if (boites && !parVerset) { caler(numero, versetVu); return; }
    // les blocs ne sont remesurés à la nouvelle largeur qu'après coup : le premier saut se fie aux anciennes hauteurs
    // et s'arrête trop haut ou trop bas ; on recale deux fois, sous la barre du haut qui flotte en paysage
    const t = departDe(i, numero), haut = paysage ? hautBarre : 0;
    const recaler = () => { if (i - t > 0) liste.current?.scrollToIndex({ index: i - t, viewPosition: 0, viewOffset: haut, animated: false }); };
    const ts = [setTimeout(recaler, 300), setTimeout(recaler, 700)];
    return () => ts.forEach(clearTimeout);
  }, [paysage]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fond }} edges={['top', 'left', 'right']}>
      {/* toujours rendue : démontée en paysage alors qu'elle cache la barre d'état, elle la laissait cachée en portrait */}
      <StatusBar hidden={paysage && !montrer} style={C.sombre ? 'light' : 'dark'} />
      {/* barre : menu, sourate et repères sur une ligne fine (comme Tarteel), lecture Hafs / Warsh, réglages */}
      <Animated.View pointerEvents={montrer ? 'auto' : 'none'} onLayout={(e) => setHautBarre(e.nativeEvent.layout.height)}
        style={[{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, gap: 6, borderBottomWidth: 1, borderBottomColor: C.trait, backgroundColor: C.fond }, flottante && { ...flottante, top: insets.top, left: insets.left, right: insets.right }]}>
        <Pressable onPress={() => router.push('/sourates')} hitSlop={8} style={{ padding: 8 }} accessibilityRole="button" accessibilityLabel="Sourates, juz et hizb"><Menu couleur={C.encre} /></Pressable>
        <Pressable onPress={() => router.push('/sourates')} accessibilityRole="button"
          style={{ flex: 1, backgroundColor: C.fondDoux, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 16, color: C.encre }}>{info.nom}</Text>
            <Chevron couleur={C.doux} />
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={{ fontFamily: P.normal, fontSize: 12, color: C.doux, marginTop: 1 }}>
            {priere && s.ecoute ? `Prière · rak‘a ${Math.max(1, s.rakaat)}${s.formule ? ` · ${s.formule}` : ''}`
              : `${reperes || `${numero}:${s.ecoute ? versetCourant : versetVu}`}${ici ? ` · ${ici}` : ` · ${nbVersets} versets`}`}
          </Text>
        </Pressable>
        <Pressable onPress={() => {
          // on reste au même endroit : le verset vu est converti dans la numérotation de l'autre lecture
          s.arreter();
          ouvrirVerset(numero, riwaya === 'hafs' ? versetWarsh(numero, versetVu) : versetHafs(numero, versetVu));
          choisirRiwaya(riwaya === 'hafs' ? 'warsh' : 'hafs');
        }} accessibilityRole="button"
          accessibilityLabel={`Lecture ${riwaya === 'hafs' ? 'Hafs' : 'Warsh'}, toucher pour changer`}
          style={{ paddingHorizontal: 10, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: C.cobaltTexte, justifyContent: 'center' }}>
          <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: P.demi, fontSize: 13, color: C.cobalt }}>{riwaya === 'hafs' ? 'Hafs' : 'Warsh'}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/reglages')} hitSlop={8} style={{ padding: 8 }} accessibilityRole="button" accessibilityLabel="Réglages"><Reglages couleur={C.encre} /></Pressable>
      </Animated.View>

      {!s.pret ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          {s.erreur ? (
            <>
              <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.texte, paddingHorizontal: 24, textAlign: 'center' }}>Le correcteur n’a pas pu se charger. Ferme les autres apps ouvertes, puis réessaie.</Text>
              <Text style={{ fontFamily: P.normal, fontSize: 12, color: C.doux, paddingHorizontal: 24, textAlign: 'center' }}>{s.erreur}</Text>
              <Pressable onPress={s.recharger} accessibilityRole="button" style={{ backgroundColor: C.cobalt, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 }}>
                <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.sombre ? C.fond : '#fff' }}>Réessayer</Text>
              </Pressable>
            </>
          ) : <ActivityIndicator color={C.cobalt} />}
          {!s.erreur && <Text style={{ fontFamily: P.normal, color: C.doux }}>Chargement du modèle…</Text>}
        </View>
      ) : (
      <Pressable style={{ flex: 1 }} disabled={!paysage} onPress={basculerBarres} accessible={false}>
      {livre ? (
        <Livre key={policesTexte ? 'polices' : 'sans-polices'} riwaya={riwaya} paysage={paysage} onDefiler={cacherBarres} mushaf={mushafLivre!} largeur={width - insets.left - insets.right} page={pageLivre} onPage={tournerPage} marge={8 + (paysage || VERRE ? BARRE : 0) + (VERRE && !paysage ? insets.bottom : 0)} tajwid={tajwid}
          version={{ e: s.etats, c: s.courant, k: s.ecoute, suit: s.suit, parCoeur, indices, avis, tajwid, sf: s.souffleur, al: s.alerte, theme }}
          styleMot={(g) => (g >= debutL && g - debutL < s.mots.length ? styleMot(g - debutL) : null)}
          onVerset={(g) => { const m = mushafLivre!.mots[g]; setVerset({ s: m.mot.verset.s, v: m.v }); }}
          marque={(g) => { const m = mushafLivre!.mots[g]; return !!marqueDe(riwaya, m.mot.verset.s, m.v); }}
          onMot={(g) => {
            if (g >= debutL && g - debutL < s.mots.length) toucherMot(g - debutL);
            else { const m = mushafLivre!.mots[g]; ouvrirVerset(m.mot.verset.s, m.v); }
          }} />
      ) : (
        <FlatList
          key={policesTexte ? 'polices' : 'sans-polices'}
          ref={liste}
          data={affiches}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onStartReached={remonter} onStartReachedThreshold={1.5}
          keyExtractor={(b) => b.cle}
          onScrollToIndexFailed={(e) => {
            if (essais.current++ > 15) { visee.current = null; return; }
            liste.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: false });
            setTimeout(() => liste.current?.scrollToIndex({ index: e.index, viewPosition: 0, animated: false }), 80);
          }}
          onViewableItemsChanged={visibles}
          onScrollBeginDrag={() => { visee.current = null; glisse.current = true; cacherBarres(); }}
          scrollEventThrottle={100}
          onScroll={(e) => { decalage.current = e.nativeEvent.contentOffset.y; if (glisse.current && e.nativeEvent.contentOffset.y < 600) remonter(); }}
          viewabilityConfig={VISIBILITE}
          contentContainerStyle={{ paddingHorizontal: 9, paddingTop: 4 + (paysage ? hautBarre : 0), paddingBottom: 40 + (paysage || VERRE ? BARRE : 0) + (VERRE && !paysage ? insets.bottom : 0) + hautPanneaux }}
          initialNumToRender={4} windowSize={9} maxToRenderPerBatch={4}
          renderItem={({ item: bloc, index: ib }: { item: Bloc; index: number }) => {
            if (bloc.titre) return <TitreSourate s={bloc.s} taille={taille} premier={ib === 0 && debut === 0} complexe={complexe} />;
            const courante = bloc.s === numero;
            return (
            <View>
            {parVerset && (
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginTop: 14, marginBottom: 2, paddingRight: 6 }}>
                <Pressable onPress={() => setVerset({ s: bloc.s, v: bloc.versets[0].v })} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Verset ${bloc.versets[0].v} : traduction, signet, note, écoute`}
                  style={{ width: 26, height: 26, transform: [{ rotate: '45deg' }], borderWidth: 1.2, borderColor: marqueDe(riwaya, bloc.s, bloc.versets[0].v) ? OR : C.cobaltTexte, borderRadius: 5, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ transform: [{ rotate: '-45deg' }], fontFamily: P.demi, fontSize: 11, color: numero_(bloc.s, bloc.versets[0].v) }}>{bloc.versets[0].v}</Text>
                </Pressable>
                <View style={{ flex: 1, height: 1, backgroundColor: C.trait }} />
              </View>
            )}
            {!parCoeur && <PastillesRecit s={bloc.s} versets={bloc.versets.map((x) => x.v)} riwaya={riwaya} />}
            {(affichage !== 'traduction' || lignes.arabe || parCoeur) && (() => {
              const styleTexte = { fontFamily: policePrete(complexe ? POLICE_LIVRE : police), fontSize: taille, lineHeight: Math.round(taille * (parVerset ? 1.9 : 2)), writingDirection: 'rtl', color: C.texte } as const;
              const mot = (item: Bloc['versets'][number], m: Bloc['versets'][number]['mots'][number], j: number) => {
                const place = item.debut + j - base;    // place dans la sourate en cours
                const st0 = courante ? styleMot(place) : parCoeur ? { color: cache() } : null;
                const st = motLu && motLu === `${m.mot.verset.s}:${m.mot.verset.v}:${m.mot.k}` ? { color: C.cobalt, ...(st0 ?? {}), backgroundColor: surligne(), borderRadius: 6 } : st0;   // un mot masqué le reste
                const t = (complexe ? versQPC(m.mot.verset.t[m.mot.k]) : m.mot.verset.t[m.mot.k]) + waqf(m.mot.verset.s, m.mot.verset.v, m.mot.k, m.mot.verset.r);
                // couleurs du tajwid sur les mots encore neutres (une faute, un mot récité gardent leur couleur)
                const parts = tajwid && !(st && 'color' in st && st.color) ? colorer(m.mot.verset, m.mot.k, t) : null;
                return { st, contenu: parts && parts.length > 1 ? parts.map((x, n) => x.c ? <Text key={n} style={{ color: TEINTES[x.c] }}>{ecrireMot(riwaya, x.t)}</Text> : <Fragment key={n}>{ecrireMot(riwaya, x.t)}</Fragment>) : ecrireMot(riwaya, t),
                  toucher: () => (courante ? toucherMot(place) : ouvrirVerset(bloc.s, item.v)),
                  long: () => setVerset({ s: bloc.s, v: item.v }) };
              };
              if (boites) {
                // police du Complexe : la justification d'iOS efface la dernière voyelle de chaque ligne. Chaque mot est donc
                // une boîte, les lignes sont remplies par l'espace entre les mots ; la dernière ligne reste à droite.
                // gardée d'un rendu à l'autre : onLayout ne repasse pas quand seule la couleur d'un mot change
                const pos = (positions.current[bloc.cle] ??= {});
                const bd = bordsTexte(taille, Platform.OS === 'android');   // sans elle, la fin des mots et les signes de pause sont rognés
                return (
                  <View ref={(t) => { texteRefs.current[bloc.cle] = t; }}
                    style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: Math.round(taille * 0.28), paddingHorizontal: 5 }}>
                    {bloc.versets.map((item) => [
                      ...item.mots.map((m, j) => {
                        const x = mot(item, m, j);
                        return <Text key={item.debut + j} onLayout={(e) => { pos[item.debut + j] = e.nativeEvent.layout.y; }}
                          style={[styleTexte, bd.style, x.st]} suppressHighlighting onPress={x.toucher} onLongPress={x.long}>{bd.avant}{x.contenu}{bd.apres}</Text>;
                      }),
                      !parVerset && <Text key={`n${item.v}`} style={[styleTexte, { color: numero_(bloc.s, item.v) }]} onPress={() => setVerset({ s: bloc.s, v: item.v })}>{ecrire(riwaya, '\u06DD' + chiffresArabes(item.v))}</Text>,
                    ])}
                    <View style={{ flexGrow: 1 }} />
                  </View>
                );
              }
              return (
                <Text ref={(t) => { texteRefs.current[bloc.cle] = t; }}
                  onTextLayout={(e) => { mises.current[bloc.cle] = e.nativeEvent.lines.map((l) => ({ y: l.y, n: l.text.length })); }}
                  style={[styleTexte, { textAlign: parVerset ? 'right' : 'justify', paddingHorizontal: 5 }]}>
                  {bloc.versets.map((item) => [
                    ...item.mots.map((m, j) => {
                      const x = mot(item, m, j);
                      return (
                        // l'espace reste hors du mot : le soulignement des fautes ne déborde pas sur le mot suivant
                        <Fragment key={item.debut + j}>
                          <Text style={x.st} suppressHighlighting onPress={x.toucher} onLongPress={x.long}>{x.contenu}</Text>
                          {j === item.mots.length - 1 ? '\u00A0' : sep}
                        </Fragment>
                      );
                    }),
                    !parVerset && <Text key={`n${item.v}`} style={{ color: numero_(bloc.s, item.v) }} onPress={() => setVerset({ s: bloc.s, v: item.v })}>{ecrire(riwaya, '\u06DD' + chiffresArabes(item.v))}{sep}</Text>,
                  ])}
                </Text>
              );
            })()}
            {affichage === 'traduction' && !parCoeur && (() => {
              const v = bloc.versets[0].v;
              return (
                <View style={{ gap: 6, marginTop: 4 }}>
                  {lignes.phonetique && <LignePhonetique mots={bloc.versets[0].mots.map((m) => m.mot)} riwaya={riwaya} taille={taille} />}
                  {lignes.traduction && (() => {
                    const fr = traductionDe(bloc.s, v, riwaya);
                    return fr ? <Text style={{ fontFamily: P.normal, fontSize: Math.round(taille * 0.56), lineHeight: Math.round(taille * 0.84), color: C.texte }}>{fr}</Text>
                      : <Text style={{ fontFamily: P.normal, fontStyle: 'italic', fontSize: Math.round(taille * 0.48), color: C.doux }}>Traduction avec le verset suivant.</Text>;
                  })()}
                </View>
              );
            })()}
            </View>
            );
          }}
        />
      )}
      </Pressable>
      )}

      {/* au-dessus de la barre du bas : fautes à reprendre, message */}
      <View pointerEvents="box-none" onLayout={(e) => setHautPanneaux(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: BARRE + insets.bottom + 8, gap: 10 }}>
        <LecteurFlottant enLigne />
        {priere && s.ecoute && (s.souffleur != null || s.alerte != null) && (() => {
          // bandeau de prière : la suite du texte quand l'imam bloque, le mot attendu quand il se trompe
          const suite = s.souffleur != null;
          const de = suite ? s.souffleur! : s.alerte!;
          const ms = s.mots.slice(de, de + (suite ? 4 : 1));
          if (!ms.length) return null;
          const t = ms.map((m, i) => <Fragment key={i}>{i ? ' ' : ''}{ecrireMot(riwaya, (complexe ? versQPC(m.mot.verset.t[m.mot.k]) : m.mot.verset.t[m.mot.k]) + waqf(m.mot.verset.s, m.mot.verset.v, m.mot.k, m.mot.verset.r))}</Fragment>);
          return (
            <View accessibilityLiveRegion="polite" style={{ marginHorizontal: 12, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8,
              backgroundColor: suite ? (C.sombre ? C.conseilFond : '#fff4cc') : C.fauteFond, borderWidth: 1.5, borderColor: suite ? '#e0a100' : C.faute }}>
              <Text style={{ fontFamily: P.demi, fontSize: 13, color: suite ? C.conseilTexte : C.fauteTexte }}>{suite ? 'La suite' : 'Attendu'} · {ms[0].mot.verset.s}:{ms[0].v}</Text>
              <Text style={{ fontFamily: policePrete(complexe ? POLICE_LIVRE : police), fontSize: 34, lineHeight: 64, color: C.encre, textAlign: 'right', writingDirection: 'rtl' }}>{t}</Text>
            </View>
          );
        })()}
        {entrainement && s.pret && (
          <Entrainement s={s} numero={numero} riwaya={riwaya} versetVu={versetVu} cacher={cacherTexte} depart={exercice} onFermer={() => setEntrainement(false)} />
        )}
        {/* pendant une prière, rien d'autre que la suite soufflée ; pendant un exercice, sa carte dit déjà le résultat */}
        {!(priere && s.ecoute) && (
          <Bulle fautes={entrainement ? [] : fautes} fin={s.ecoute || entrainement ? null : finSeance} message={messageVu} aTrier={s.ecoute ? 0 : neufs} riwaya={riwaya}
            ouvrirFaute={setOuverte} ouvrirEnregistrements={() => router.push('/enregistre')} />
        )}
      </View>

      {/* barre du bas : petits boutons à gauche, micro rond à droite ; le texte s'arrête au-dessus */}
      <Animated.View pointerEvents={montrer ? 'auto' : 'none'} style={VERRE
        ? [{ position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom - 6, 10), height: BARRE - 8, zIndex: 10 }, flottante && { opacity: fondu }]
        : [{ height: BARRE + insets.bottom, paddingBottom: insets.bottom, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: C.fond, borderTopWidth: 1, borderTopColor: C.trait }, flottante && { ...flottante, bottom: 0 }]}>
        <Verre>
        {s.ecoute ? (
          <Text numberOfLines={1} maxFontSizeMultiplier={1.4} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: P.demi, fontSize: 15, color: C.encre }}>
            {priere ? `Prière · rak‘a ${Math.max(1, s.rakaat)}` : 'J’écoute…'}  <Text style={{ fontFamily: P.normal, color: C.doux }}>touche le micro pour arrêter</Text>
          </Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
            <Pastille actif={priere} onPress={() => { if (!priere) { setParCoeur(false); setEntrainement(false); } setPriere(!priere); }} a11y="Mode prière">Prière</Pastille>
            {priere
              ? <>
                  <Pastille actif={ecranNoir} onPress={() => setEcranNoir((x) => !x)} a11y="Écran noir : enregistrer sans regarder">Écran noir</Pastille>
                  {reprise && <Pastille actif={false} onPress={() => ouvrirVerset(reprise.s, vReprise)} a11y={`Reprendre au verset ${reprise.s}:${vReprise}, là où la dernière prière s’est arrêtée`}>{`↻ ${reprise.s}:${vReprise}`}</Pastille>}
                </>
              : <>
                  <Pastille actif={parCoeur && !entrainement} onPress={() => { setEntrainement(false); setParCoeur((x) => !x); }} a11y="Mode par cœur : texte caché">Par cœur</Pastille>
                  <Pastille actif={entrainement} onPress={() => { if (entrainement) cacherTexte(null); setExercice('menu'); setEntrainement((x) => !x); }} a11y="S’entraîner : écouter puis réciter, continue le verset">S’entraîner</Pastille>
                </>}
          </ScrollView>
        )}
        <Pressable disabled={!s.pret} onPress={() => (s.ecoute ? s.arreter() : s.demarrer(Math.max(0, s.mots.findIndex((m) => m.v === versetVu))))}
          onLongPress={s.simuler ? () => s.simuler!(priere ? `${SERVEUR_ESSAI}/priere.wav` : `${SERVEUR_ESSAI}/${riwaya === 'warsh' ? 'warsh-fatiha' : 'fatiha'}.wav`) : undefined}
          accessibilityRole="button" accessibilityLabel={s.ecoute ? 'Arrêter l’écoute' : priere ? 'Commencer la prière' : 'Réciter'}
          style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
            backgroundColor: s.ecoute ? C.faute : C.cobalt, opacity: s.pret ? 1 : 0.4,
            transform: [{ scale: s.ecoute ? 1 + Math.min(s.niveau, 1) * 0.12 : 1 }],
            shadowColor: s.ecoute ? C.faute : C.cobalt, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
          <Micro taille={28} couleur={C.sombre && !s.ecoute ? C.fond : '#fff'} />
        </Pressable>
        </Verre>
      </Animated.View>

      {priere && ecranNoir && s.ecoute ? (
        // écran noir : rien ne s'allume pendant la prière ; deux touches rapprochées arrêtent (une touche par mégarde ne fait rien)
        <Pressable accessibilityRole="button" accessibilityLabel="Toucher deux fois pour arrêter l’enregistrement"
          onPress={() => { const t = Date.now(); if (t - derniereTouche.current < 450) s.arreter(); derniereTouche.current = t; }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: insets.bottom + 40 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#5a1015', marginBottom: 14 }} />
          <Text style={{ fontFamily: P.normal, fontSize: 13, color: '#3a3f4d', textAlign: 'center' }}>
            Enregistrement de la prière · rak‘a {Math.max(1, s.rakaat)}{'\n'}Touche deux fois pour arrêter
          </Text>
        </Pressable>
      ) : null}
      {tajwidOuvert ? <FeuilleTajwid parts={tajwidOuvert} onFermer={() => setTajwidOuvert(null)} /> : null}
      {verset ? <FeuilleVerset s={verset.s} v={verset.v} riwaya={riwaya} onFermer={() => setVerset(null)}
        onTafsir={tafsirActif ? () => { const x = verset; setVerset(null); setTimeout(() => setTafsir(x), 350); } : undefined} /> : null}
      {tafsir ? <FeuilleTafsir s={tafsir.s} v={tafsir.v} riwaya={riwaya} onFermer={() => setTafsir(null)} /> : null}
      {s.bilanPriere ? <RecapPriere bilan={s.bilanPriere} onFermer={s.fermerBilan}
        onVoir={(so) => { s.fermerBilan(); choisirSourate(so); }} /> : null}
      <FeuilleFaute fautes={fautes} index={ouverte} sourate={numero} onFermer={() => setOuverte(null)} onChanger={setOuverte}
        onCorrige={corrige} onPasFaute={pasFaute} motsAutour={motsAutour} nbMots={(f) => s.mots[f.place]?.mot.verset.t.length ?? 0} />
    </SafeAreaView>
  );
}

/** en-tête de sourate dans le texte qui défile : cartouche à double filet, nom en calligraphie, puis la basmala
 *  (glyphe ﷽ d'Amiri, calligraphiée comme dans les mushafs) ; pas de basmala pour At-Tawba, ni pour Al-Fatiha en Hafs
 *  (c'est son verset 1 ; Warsh ne la compte pas, on l'écrit en tête). Warsh a sa propre numérotation. */

function TitreSourate({ s, taille, premier, complexe }: { s: number; taille: number; premier: boolean; complexe: boolean }) {
  const info = SOURATES[s - 1];
  return (
    <View style={{ alignItems: 'center', marginTop: premier ? 8 : 28, marginBottom: 4 }}>
      <BandeauSourate n={s} nom={info.ar} versets={complexe ? info.versets : NB_VERSETS_WARSH[s - 1]} />
      {(s !== 1 || !complexe) && s !== 9 && <Text style={{ fontFamily: policePrete(POLICE_CORAN), fontSize: Math.round(taille * 1.05), lineHeight: Math.round(taille * 2.1), color: C.encre, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>{'\uFDFD'}</Text>}
    </View>
  );
}

/** la barre du bas : une capsule de verre (iOS 26 et plus), ou ses enfants tels quels */
function Verre({ children }: { children: React.ReactNode }) {
  if (!VERRE) return <>{children}</>;
  return (
    // le verre suit le thème de l'app, pas l'apparence du système : en Nuit, une capsule claire rendait les libellés illisibles
    <GlassView glassEffectStyle="regular" isInteractive colorScheme={C.sombre ? 'dark' : 'light'}
      style={{ flex: 1, borderRadius: 38, paddingLeft: 12, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
      {children}
    </GlassView>
  );
}
