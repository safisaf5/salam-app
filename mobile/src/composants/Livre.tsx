// Affichage « Livre » : les 604 pages du mushaf de Médine (édition 1421), 15 lignes chacune, mot pour mot à leur
// place (glyphes et polices du Complexe du roi Fahd, scripts/construire_livre_hafs.py). On tourne les pages comme un livre arabe,
// ou on les fait défiler de haut en bas (réglage « Tourner les pages / Défiler », src/lib/livre.ts).
// En Warsh : les 604 pages du mushaf Warsh du Complexe (scripts/construire_livre_warsh.py), police UthmanicWarsh.
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, Text, View, type TextStyle } from 'react-native';
import * as Font from 'expo-font';
import { chargerPolice, ecrire, ecrireWarsh, policePage, policePrete, POLICES_TEXTE, warshDeSecours } from '../lib/polices';
import { choisirModeLivre, useModeLivre, useZoomLivre, type ModeLivre } from '../lib/livre';
import { ressources } from '../lib/ressources';
import { C, P, POLICE_WARSH, chiffresArabes } from '../theme';
import { orTexte } from './Marge';
import { BandeauSourate } from './BandeauSourate';
import { DEPASSE } from './bords';
import { ecrireMot, morceaux } from './ecriture';
import { colorer, TEINTES } from '../moteur/tajwid';
import { construire, type Mushaf } from '../moteur/mushaf';
import { versQPC } from '../moteur/ecriture';
import { composer, ESPACE_RUB, largeurA, ligneDe, tailleLivre, type LigneLivre, type LigneSource, type Morceau, type Reglage } from '../moteur/composition';
import { NB_VERSETS_WARSH } from '../donnees/warsh';
import { rubAvant, sajdaApres } from '../lib/reperes';

// polices QCF V2 : chaque mot est un glyphe de la police de sa page, [place, glyphe] ; place -1 pour le numéro de
// verset. Lignes [-s] : cartouche de la sourate s ; [0] : basmala.
type LigneV2 = [number, string][] | [number];
const LIVRE2: LigneV2[][] = require('../donnees/livre2.json');
const DEBUTS_V2 = LIVRE2.map((pg) => {
  for (const l of pg) if (Array.isArray(l[0])) for (const [pl] of l as [number, string][]) if (pl >= 0) return pl;
  return 0;
});
/** page de l'édition 1421 (polices QCF) où se trouve le mot ; quelques pages commencent à quelques mots d'écart */
export function pageV2(place: number) {
  let a = 0, b = DEBUTS_V2.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (DEBUTS_V2[m] <= place) a = m; else b = m - 1; }
  return a + 1;
}
const SOURATES: { n: number; nom: string; ar: string; versets: number }[] = require('../donnees/sourates.json');
// mushaf Warsh : 15 lignes par page comme LIVRE, les places sont celles du Coran Warsh de l'app (assets/coran/warsh.coran)
const LIVRE_WARSH: number[][][] = require('../donnees/livre_warsh.json');
const DEBUTS_WARSH = LIVRE_WARSH.map((pg) => pg.find((l) => l.length === 2)![0]);
/** page du mushaf Warsh où se trouve le mot */
export function pageWarsh(place: number) {
  let a = 0, b = DEBUTS_WARSH.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (DEBUTS_WARSH[m] <= place) a = m; else b = m - 1; }
  return a + 1;
}
// largeur de chaque mot, en cadratins (scripts/largeurs_livre.py)
const LARGEURS: { v2: string[]; v4: string[] } = require('../donnees/largeurs_hafs.json');
const LARGEURS_WARSH: { mots: string; numeros: string } = require('../donnees/largeurs_warsh.json');
let mushafWarsh: Promise<Mushaf> | null = null;
/** tout le Coran Warsh en une liste de mots, découpé en pages du mushaf Warsh (le Coran Warsh est déjà chargé
 *  pour la récitation : ressources() le garde en mémoire) */
export function useMushafWarsh(actif: boolean): Mushaf | null {
  const [m, setM] = useState<Mushaf | null>(null);
  useEffect(() => {
    if (!actif || m) return;
    if (!mushafWarsh) {
      mushafWarsh = ressources('warsh').then((r) => {
        const x = construire(r.coran, require('../donnees/mushaf_warsh.json'));
        // bornes exactes des pages (4 versets passent d'une page à l'autre)
        return { ...x, pageDe: pageWarsh, bornesPage: (n: number) => [DEBUTS_WARSH[n - 1], DEBUTS_WARSH[n] ?? x.mots.length] as [number, number] };
      });
      mushafWarsh.catch(() => { mushafWarsh = null; });
    }
    let vivant = true;
    mushafWarsh.then((x) => { if (vivant) setM(x); }, () => {});
    return () => { vivant = false; };
  }, [actif]);
  return actif ? m : null;
}
export const POLICE_LIVRE = 'KFGQPCHafs';
export const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
// basmala en Warsh, dans l'écriture du Coran Warsh de l'app (fin du verset 27:30)
export const BASMALA_WARSH = '\u0628\u0650\u0633\u0652\u0645\u0650 \u0874\u06EC\u0644\u0644\u0651\u064E\u0647\u0650 \u0874\u06EC\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0874\u06EC\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650';
const ANDROID = Platform.OS === 'android';
/** blanc entre deux mots, de n points : une espace insécable de la police livrée avec l'app, toujours la même sur tous les
 *  téléphones (les polices de page n'en ont pas, et celle de secours change de largeur d'un téléphone à l'autre) */
const ESPACE_HANKEN = 0.26;
const blanc = (n: number) => <Text style={{ fontFamily: P.normal, fontSize: Math.max(0.5, n / ESPACE_HANKEN) }}>{'\u00A0'}</Text>;
const INDEX = LIVRE2.map((_, i) => i);
// signes de pause du mushaf (ج، صلى، قلى, ۛ…), absents du texte phonétique : repris du texte uthmani de Tanzil
const WAQF: Record<string, Record<string, string>> = require('../donnees/waqf.json');
// en Warsh, les mêmes signes reportés mot à mot sur la numérotation Warsh (scripts/traduction_warsh.mjs)
const WAQF_WARSH: Record<string, Record<string, string>> = require('../donnees/waqf_warsh.json');
export const waqf = (s: number, v: number, k: number, r?: string) => (r === 'warsh' ? WAQF_WARSH : WAQF)[`${s}:${v}`]?.[k] ?? '';
export { versQPC };

interface Props {
  mushaf: Mushaf;
  largeur: number;
  page: number;                                   // page à montrer (1…604) ; change quand la récitation avance
  styleMot: (g: number) => TextStyle | null;      // g : place du mot dans tout le Coran
  onMot: (g: number) => void;
  onVerset?: (g: number) => void;                 // numéro touché ou appui long : le verset du mot g
  marque?: (g: number) => boolean;                // ce verset a un signet ou une note
  onPage: (page: number) => void;                 // page tournée à la main
  marge: number;                                  // place laissée en bas pour le micro
  version: unknown;                               // change quand les couleurs des mots changent
  tajwid?: boolean;                               // lettres colorées selon les règles du tajwid
  uni?: boolean;                                  // texte caché : mêmes pages, sans aucune couleur de règle
  paysage?: boolean;                              // à l'horizontale : la page défile en hauteur, le texte suit la largeur
  onDefiler?: () => void;                         // début d'un défilement (pour cacher les barres)
  riwaya?: 'hafs' | 'warsh';                      // Warsh : mushaf Warsh du Complexe, places du Coran Warsh
  suivi?: number | null;                          // mot que la voix suit (place dans tout le Coran) : sa ligne reste à l'écran
  visee?: { g: number; n: number } | null;        // verset demandé : sa ligne est amenée à l'écran (n change à chaque demande)
}

const NB_PAGES = 604;
// défilement : l'en-tête de chaque page (filet et numéro) en plus de ses 15 lignes
const HAUT_PAGE = 6, BAS_PAGE = 34;

/** marge de chaque côté de la page */
const COTE = 8;
/** hauteur d'une ligne, en tailles de lettres : au moins / en défilant / agrandi ou à l'horizontale */
const LIGNE = { hafs: [1.62, 1.8, 1.74], warsh: [1.7, 1.85, 1.82] } as const;

/** largeur de ۞ et de ۩ dans la police Warsh du Complexe, en cadratins */
const LARGE_RUB = 0.62, LARGE_SAJDA = 0.45;
/** les mots d'une page et leur largeur, tels que la police de cette page les dessine */
function source(n: number, riwaya: 'hafs' | 'warsh', tajwid: boolean, mushaf: Mushaf): LigneSource[] {
  if (riwaya === 'warsh') {
    return LIVRE_WARSH[n - 1].map((l) => {
      if (l.length === 1) return l[0] < 0 ? { s: -l[0] } : { basmala: true as const };
      const mots: Morceau[] = [];
      for (let g = l[0]; g < l[1]; g++) {
        const m = mushaf.mots[g], v = m.mot.verset, fin = m.mot.k === v.t.length - 1;
        mots.push({ g, c: '', l: largeurA(LARGEURS_WARSH.mots, g) + (rubAvant('warsh', v.s, v.v, m.mot.k) ? LARGE_RUB + ESPACE_RUB : 0) + (sajdaApres('warsh', v.s, v.v, fin) ? LARGE_SAJDA + ESPACE_RUB : 0) });
        if (fin) mots.push({ g: -1 - g, c: '', l: largeurA(LARGEURS_WARSH.numeros, m.v - 1) });
      }
      return { mots };
    });
  }
  let i = 0, dernier = DEBUTS_V2[n - 1] - 1;   // un numéro peut ouvrir la page : il suit le dernier mot de la page d'avant
  const w = LARGEURS[tajwid ? 'v4' : 'v2'][n - 1];
  return LIVRE2[n - 1].map((l) => {
    if (!Array.isArray(l[0])) return (l[0] as number) < 0 ? { s: -(l[0] as number) } : { basmala: true as const };
    return { mots: (l as [number, string][]).map(([g, c]) => { if (g >= 0) dernier = g; return { g: g >= 0 ? g : -1 - dernier, c, l: largeurA(w, i++) + (c.includes(' ') ? ESPACE_RUB : 0) }; }) };
  });
}
const reglage = (n: number, riwaya: 'hafs' | 'warsh', tajwid: boolean, dispo: number, zoom: number, plafond?: number): Reglage =>
  ({ ecriture: riwaya === 'warsh' ? 'warsh' : tajwid ? 'v4' : 'v2', dispo: riwaya === 'warsh' && warshDeSecours() ? dispo - 6 : dispo, zoom, plafond, centre: n <= 2 });

/** hauteur de chaque page et place de son haut, en défilant (gardées : 604 pages à composer) */
let mesures: { cle: string; haut: number[] } | null = null;
function hauts(riwaya: 'hafs' | 'warsh', tajwid: boolean, dispo: number, zoom: number, mushaf: Mushaf): number[] {
  const cle = [riwaya, tajwid, dispo, zoom].join();
  if (mesures?.cle === cle) return mesures.haut;
  const haut = [0];
  for (let n = 1; n <= NB_PAGES; n++) {
    const o = reglage(n, riwaya, tajwid, dispo, zoom);
    const lignes = composer(source(n, riwaya, tajwid, mushaf), o).length;
    haut.push(haut[n - 1] + HAUT_PAGE + lignes * Math.round(tailleLivre(o) * LIGNE[riwaya][1]) + BAS_PAGE);
  }
  mesures = { cle, haut };
  return haut;
}

export function Livre(props: Props) {
  const { largeur, page, onPage, marge, version, tajwid = false, uni = false, paysage = false, onDefiler, riwaya = 'hafs', mushaf, suivi = null, visee = null } = props;
  const mode = useModeLivre();
  // couché, la page remplit déjà la largeur : agrandie en plus, il n'en restait que deux lignes
  const reglee = useZoomLivre(), zoom = paysage ? 1 : reglee;
  const defiler = mode === 'defiler';
  const liste = useRef<FlatList<number>>(null);
  const affichee = useRef(page);
  const [hauteur, setHauteur] = useState(0);
  // la barre du bas (en verre sur iOS 26) passe par-dessus le Livre : les 15 lignes tiennent au-dessus d'elle
  const hUtile = Math.max(0, hauteur - marge);
  const dispo = largeur - 2 * COTE;
  const haut = useMemo(() => (defiler ? hauts(riwaya, tajwid, dispo, zoom, mushaf) : null), [defiler, riwaya, tajwid, dispo, zoom, mushaf]);
  const pas = haut ? `d${dispo}/${zoom}/${tajwid}` : `p${largeur}`;
  const offsetDe = (p: number) => (haut ? haut[p - 1] : (p - 1) * largeur);
  // polices des pages voisines chargées à l'approche (Hafs : une police par page)
  const prevenir = (p: number) => {
    if (riwaya !== 'hafs') return;
    for (const q of [p, p + 1, p - 1, p + 2]) if (q >= 1 && q <= NB_PAGES) {
      const { famille, url } = policePage(q, tajwid, uni);
      chargerPolice(famille, url).catch(() => {});
    }
  };
  useEffect(() => {
    if (page === affichee.current) return;
    // un saut lointain se fait sans animation : sinon chaque page traversée serait affichée (et sa police téléchargée)
    const proche = Math.abs(page - affichee.current) <= 2;
    affichee.current = page;
    prevenir(page);
    liste.current?.scrollToOffset({ offset: offsetDe(page), animated: proche });
  }, [page]);
  // en défilant, la ligne du mot récité (ou du verset demandé) est amenée au tiers de l'écran ; en tournant les pages, c'est la
  // page elle-même qui défile si elle est agrandie (voir PageMushaf)
  const montrerLigne = (g: number, animated: boolean) => {
    if (!haut || !hauteur) return;
    const p = riwaya === 'warsh' ? pageWarsh(g) : pageV2(g), o = reglage(p, riwaya, tajwid, dispo, zoom);
    const k = ligneDe(composer(source(p, riwaya, tajwid, mushaf), o), g), h = Math.round(tailleLivre(o) * LIGNE[riwaya][1]);
    affichee.current = p;
    liste.current?.scrollToOffset({ offset: Math.max(0, haut[p - 1] + HAUT_PAGE + Math.max(0, k) * h - hauteur * 0.28), animated });
  };
  const ligneSuivie = useRef('');
  useEffect(() => {
    if (suivi == null || !haut) { ligneSuivie.current = ''; return; }
    const p = riwaya === 'warsh' ? pageWarsh(suivi) : pageV2(suivi);
    const cle = `${p}/${ligneDe(composer(source(p, riwaya, tajwid, mushaf), reglage(p, riwaya, tajwid, dispo, zoom)), suivi)}`;
    if (cle === ligneSuivie.current) return;
    ligneSuivie.current = cle;
    montrerLigne(suivi, true);
  }, [suivi, haut, hauteur]);
  // une seule fois par demande : après une rotation ou un changement de taille, la page ramenait à un verset visé bien avant
  const viseeFaite = useRef(0);
  useEffect(() => {
    if (!visee || visee.n === viseeFaite.current) return;
    if (!haut) { viseeFaite.current = visee.n; return; }
    const t = setTimeout(() => { viseeFaite.current = visee.n; montrerLigne(visee.g, false); }, 60);
    return () => clearTimeout(t);
  }, [visee?.n, haut, !hauteur]);
  // au montage (ouverture, changement de lecture ou de mode), la liste ne tient pas toujours initialScrollIndex :
  // on se recale sur la page voulue une fois la mise en page faite
  useEffect(() => {
    const caler = () => liste.current?.scrollToOffset({ offset: offsetDe(affichee.current), animated: false });
    prevenir(affichee.current);
    if (visee && haut) return;
    requestAnimationFrame(caler);
    const t = setTimeout(caler, 300);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // l'écran tourne, ou le texte change de taille : on se replace sur la page affichée
  const pasAvant = useRef(pas);
  const tourne = useRef(false);            // pendant ce temps, la position lue par le défilement est fausse
  if (pasAvant.current !== pas) tourne.current = true;
  useEffect(() => {
    if (pasAvant.current === pas) return;
    pasAvant.current = pas;
    const caler = () => liste.current?.scrollToOffset({ offset: offsetDe(affichee.current), animated: false });
    requestAnimationFrame(caler);
    const t = setTimeout(() => { caler(); tourne.current = false; }, 350);
    return () => clearTimeout(t);
  }, [pas]);
  // défilement : la page en cours est celle qui occupe le haut de l'écran (un tiers de la hauteur)
  const finDefilement = (x: number) => {
    if (tourne.current) return;
    let p = Math.floor((x + largeur / 2) / largeur) + 1;
    if (haut) { const y = x + hauteur / 3; let a = 0, b = NB_PAGES - 1; while (a < b) { const m = (a + b + 1) >> 1; if (haut[m] <= y) a = m; else b = m - 1; } p = a + 1; }
    p = Math.min(NB_PAGES, Math.max(1, p));
    if (p !== affichee.current) { affichee.current = p; onPage(p); }
  };
  const prevenirRef = useRef(prevenir); prevenirRef.current = prevenir;
  const vues = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    for (const v of viewableItems) if (v.index != null) prevenirRef.current(v.index + 1);
  });
  const rendre = ({ item: i }: { item: number }) => {
    const n = i + 1;
    const contenu = <PageMushaf n={n} riwaya={riwaya} mushaf={mushaf} largeur={largeur} hauteur={hUtile} zoom={zoom} styleMot={props.styleMot} onMot={props.onMot} onVerset={props.onVerset} marque={props.marque}
      marge={marge} version={version} tajwid={tajwid} uni={uni} onDefiler={onDefiler} paysage={paysage} defile={defiler} suivi={suivi} visee={visee} />;
    if (!haut) return contenu;
    return (
      <View style={{ height: haut[n] - haut[n - 1], width: largeur, paddingTop: HAUT_PAGE }}>
        <View style={{ flex: 1 }}>{contenu}</View>
        <View style={{ height: BAS_PAGE, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: C.trait }} />
          <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux }}>{n}</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: C.trait }} />
        </View>
      </View>
    );
  };
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setHauteur(e.nativeEvent.layout.height)}>
    <FlatList
      key={defiler ? `defiler-${riwaya}` : `pages-${riwaya}`}
      ref={liste}
      data={INDEX}
      horizontal={!defiler}
      inverted={!defiler}
      pagingEnabled={!defiler}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={defiler}
      initialScrollIndex={page - 1}
      getItemLayout={(_, i) => (haut ? { length: haut[i + 1] - haut[i], offset: haut[i], index: i } : { length: largeur, offset: largeur * i, index: i })}
      windowSize={defiler ? 5 : 3}
      initialNumToRender={defiler ? 2 : 1}
      maxToRenderPerBatch={2}
      removeClippedSubviews={defiler}
      contentContainerStyle={defiler ? { paddingBottom: marge + 60 } : undefined}
      keyExtractor={(i) => String(i)}
      extraData={[version, tajwid, uni, paysage, pas, suivi, visee]}
      onScrollBeginDrag={onDefiler}
      onViewableItemsChanged={vues.current}
      onMomentumScrollEnd={(e) => finDefilement(defiler ? e.nativeEvent.contentOffset.y : e.nativeEvent.contentOffset.x)}
      onScrollEndDrag={defiler ? (e) => { if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) finDefilement(e.nativeEvent.contentOffset.y); } : undefined}
      renderItem={rendre}
    />
    </View>
  );
}

/** réglage « Tourner les pages / Défiler », sous le choix du Livre */
export function ReglageLivre() {
  const mode = useModeLivre();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.fondDoux, borderRadius: 12, padding: 3 }}>
      {([['pages', 'Tourner les pages'], ['defiler', 'Défiler']] as [ModeLivre, string][]).map(([v, t]) => {
        const actif = v === mode;
        return (
          <Pressable key={v} onPress={() => choisirModeLivre(v)} accessibilityRole="radio" accessibilityState={{ checked: actif }}
            style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: actif ? C.cobalt : 'transparent' }}>
            <Text style={{ fontFamily: P.demi, fontSize: 14, color: actif ? '#fff' : C.doux }}>{t}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** une page du mushaf, Hafs (police de cette page : QCF V2 en noir, V4 avec les couleurs du tajwid dessinées dedans) ou Warsh
 *  (police UthmanicWarsh du Complexe). Chaque ligne est un seul texte : un mot dans sa propre boîte y serait rogné. */
const PageMushaf = memo(function PageMushaf({ n, riwaya, mushaf, largeur, hauteur, zoom, styleMot, onMot, onVerset, marque, marge, tajwid, uni, onDefiler, paysage, defile, suivi, visee }: {
  n: number; riwaya: 'hafs' | 'warsh'; mushaf: Mushaf; largeur: number; hauteur: number; zoom: number; styleMot: Props['styleMot']; onMot: Props['onMot']; onVerset?: Props['onVerset']; marque?: Props['marque'];
  marge: number; version: unknown; tajwid: boolean; uni: boolean; onDefiler?: () => void; paysage: boolean; defile: boolean; suivi: number | null; visee: { g: number; n: number } | null;
}) {
  const hafs = riwaya === 'hafs';
  const { famille, url } = hafs ? policePage(n, tajwid, uni) : { famille: POLICE_WARSH, url: POLICES_TEXTE[POLICE_WARSH] };
  const [charge, setCharge] = useState<string | null>(null);
  const pret = charge === famille || Font.isLoaded(famille);
  const [echec, setEchec] = useState<string | null>(null);   // hors ligne et police jamais téléchargée
  const essayer = () => { setEchec(null); return chargerPolice(famille, url).then(() => setCharge(famille), () => setEchec(famille)); };
  useEffect(() => {
    if (pret) return;
    // une page seulement traversée (défilement rapide) ne télécharge pas sa police
    const t = setTimeout(essayer, 200);
    return () => clearTimeout(t);
  }, [famille]);

  const [serree, aise, grande] = LIGNE[riwaya];
  const dispo = largeur - 2 * COTE;
  // les 15 lignes tiennent dans la hauteur si cela ne coûte pas plus d'un dixième de la taille ; sur un écran court, la page défile
  const pleine = tailleLivre(reglage(n, riwaya, tajwid, dispo, 1));
  const plafond = defile || paysage || zoom > 1 || !hauteur || (hauteur - 30) / (15 * serree) < pleine * 0.9 ? undefined : (hauteur - 30) / (15 * serree);
  const { lignes, base } = useMemo(() => {
    const o = reglage(n, riwaya, tajwid, dispo, zoom, plafond);
    return { lignes: composer(source(n, riwaya, tajwid, mushaf), o), base: tailleLivre(o) };
  }, [n, riwaya, tajwid, mushaf, dispo, zoom, plafond]);
  // les 15 lignes remplissent la hauteur, comme une page de mushaf ; agrandie ou couchée, la page défile
  const h = defile ? Math.round(base * aise) : paysage || zoom > 1 ? Math.round(base * grande) : Math.max(Math.round(base * serree), Math.floor((hauteur - 30) / Math.max(15, lignes.length)));
  const haut = paysage && !defile ? 70 : 4;

  // page plus haute que l'écran : elle suit la voix, et s'ouvre sur le verset demandé
  const defilement = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const suivie = suivi == null ? -1 : ligneDe(lignes, suivi);
  useEffect(() => {
    if (!defile && suivie >= 0) defilement.current?.scrollTo({ y: Math.max(0, haut + suivie * h - hauteur * 0.28), animated: true });
  }, [suivie, h]);
  useEffect(() => {
    const k = visee && !defile ? ligneDe(lignes, visee.g) : -1;
    if (k < 0) return;
    const t = setTimeout(() => defilement.current?.scrollTo({ y: k < 3 ? 0 : haut + k * h - hauteur * 0.2, animated: false }), 60);
    return () => clearTimeout(t);
  }, [visee?.n, pret]);

  // hors ligne, sans la police de la page : les mêmes lignes, écrites avec la police Hafs du texte. Elle est plus large par endroits :
  // à 0,84 de la taille, 99 lignes sur 100 tiennent (mesuré sur tout le mushaf), et la taille reste la même partout
  const secours = !pret && echec === famille && hafs, k84 = secours ? 0.84 : 1, ecrite = secours ? policePrete(POLICE_LIVRE) : famille;
  if (!pret && !secours) {
    return (
      <View style={{ width: largeur, height: defile ? lignes.length * h : undefined, flex: defile ? undefined : 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
        {echec === famille && (
          <>
            <Text style={{ fontFamily: P.normal, fontSize: 15, lineHeight: 22, color: C.doux, textAlign: 'center' }}>La police Warsh du Complexe du roi Fahd n’a pas pu être téléchargée.</Text>
            <Pressable onPress={essayer} accessibilityRole="button" style={{ paddingHorizontal: 18, paddingVertical: 12, borderRadius: 22, backgroundColor: C.fondDoux }}>
              <Text style={{ fontFamily: P.demi, fontSize: 15, color: C.cobalt }}>Réessayer</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }
  const mot = (g: number) => {
    const m = mushaf.mots[g], v = m.mot.verset, k = m.mot.k, sm = styleMot(g);
    const t = (hafs ? versQPC(v.t[k]) : v.t[k]) + waqf(v.s, v.v, k, riwaya);
    // un mot déjà coloré par la récitation (lu, faute, conseil, caché) garde sa couleur ; sinon les couleurs du tajwid
    const parts = tajwid && !uni && !(sm && sm.color) ? colorer(v, k, t) : null;
    const corps = parts && parts.length > 1 ? morceaux(parts).map((x, i) => (x.c ? <Text key={i} style={{ color: TEINTES[x.c] }}>{ecrireMot(riwaya, x.t)}</Text> : <React.Fragment key={i}>{ecrireMot(riwaya, x.t)}</React.Fragment>)) : ecrireMot(riwaya, t);
    // les signes de la marge, en or ; ceux d'un mot caché se cachent avec lui
    const rub = rubAvant(riwaya, v.s, v.v, k), sajda = sajdaApres(riwaya, v.s, v.v, k === v.t.length - 1), or = sm?.color === CACHE ? undefined : { color: orTexte() };
    return rub || sajda ? <>{rub && <Text style={or}>{'\u06DE'}{blanc(ESPACE_RUB * base * k84)}</Text>}{corps}{sajda && <Text style={or}>{blanc(ESPACE_RUB * base * k84)}{'\u06E9'}</Text>}</> : corps;
  };
  /** un glyphe des polices de page ; « ۞ mot » : l'espace n'existe pas dans ces polices, on le pose */
  const glyphe = (c: string, f: number) => { const i = c.indexOf(' '); return i < 0 ? c : <>{c.slice(0, i)}{blanc(ESPACE_RUB * f)}{c.slice(i + 1)}</>; };
  // marge haute et basse, rendue aussitôt : sans elle, iOS coupe les signes les plus hauts et les queues les plus basses
  const deb = Math.ceil(base * DEPASSE.qcf);
  // le texte se mesure dans une boîte plus haute que la ligne, rendue aussitôt elle aussi : mesuré dans la ligne elle-même, il était
  // coupé en bas dès que les lignes se serraient (Android, écran de 360 × 640 : plus de points sous les lettres)
  const hBoite = Math.max(h, Math.ceil(base * 2.6)), boite = { height: hBoite, marginVertical: (h - hBoite) / 2, justifyContent: 'center' } as const;
  return (
    <Contenant ref={defilement} defile={defile} largeur={largeur} onDefiler={onDefiler} style={{ paddingTop: haut, paddingBottom: defile ? 0 : paysage ? 100 : marge }}>
      {lignes.map((l: LigneLivre, k) => {
        if ('s' in l) {
          const so = SOURATES[l.s - 1];
          return (
            <View key={k} style={{ height: h, justifyContent: 'center', alignItems: 'center', paddingHorizontal: COTE, paddingTop: k ? 5 : 0 }}>
              <BandeauSourate n={so.n} nom={so.ar} versets={hafs ? so.versets : NB_VERSETS_WARSH[so.n - 1]} hauteur={Math.min(h - (k ? 9 : 4), 64)} />
            </View>
          );
        }
        if (!('mots' in l)) {
          return (
            <View key={k} style={{ height: h, justifyContent: 'center' }}>
              <View pointerEvents="box-none" style={boite}>
              <Text allowFontScaling={false} style={{ fontFamily: hafs ? policePrete(POLICE_LIVRE) : POLICE_WARSH, fontSize: Math.min(base, 40), color: C.texte, textAlign: 'center' }} numberOfLines={1}>{hafs ? BASMALA : ecrireWarsh(BASMALA_WARSH)}</Text>
              </View>
            </View>
          );
        }
        const styles = l.mots.map((m) => (m.g >= 0 ? styleMot(m.g) : null));
        return (
          <View key={k} style={{ height: h, justifyContent: 'center' }}>
            {/* texte caché (par cœur) : la ligne vide du mushaf, comme un cahier */}
            {styles.some((x) => x?.color === CACHE) && <View style={{ position: 'absolute', left: COTE, right: COTE, bottom: Math.round(h * 0.16), height: 1, backgroundColor: C.trait }} />}
            <View pointerEvents="box-none" style={boite}>
            <Text allowFontScaling={false} {...(secours ? { numberOfLines: 1, adjustsFontSizeToFit: true } : null)} style={{ fontFamily: ecrite, fontSize: l.f * k84, color: C.texte, textAlign: l.centre ? 'center' : 'right', paddingRight: l.centre ? 0 : COTE, paddingVertical: deb, marginVertical: -deb }}>
              {l.mots.map((m, i) => {
                const esp = i ? blanc(secours ? 0.2 * l.f * k84 : l.blanc) : null;
                if (m.g >= 0) return <Text key={i} suppressHighlighting onPress={() => onMot(m.g)} onLongPress={() => onVerset?.(m.g)} style={styles[i]}>{esp}{hafs && !secours ? glyphe(m.c, l.f) : mot(m.g)}</Text>;
                const fin = -1 - m.g;
                return <Text key={i} onPress={() => { if (fin >= 0) onVerset?.(fin); }} style={{ color: fin >= 0 && marque?.(fin) ? orTexte() : C.cobalt }}>{esp}{hafs && !secours ? m.c : ecrire(riwaya, '\u06DD' + chiffresArabes(mushaf.mots[fin].v))}</Text>;
              })}
            </Text>
            </View>
          </View>
        );
      })}
      {!defile && <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.doux, textAlign: 'center', marginTop: 6 }}>{n}</Text>}
    </Contenant>
  );
});

/** couleur d'un mot caché : rien du tout (un gris pâle se lisait encore, vu le 01.01.2027). Sur Android, React Native prend une couleur
 *  tout à fait transparente pour une absence de couleur, et le mot revenait en noir : on garde une opacité de 1 sur 255 */
export const CACHE = ANDROID ? '#80808001' : 'transparent';

/** une page : défile seule en hauteur quand on tourne les pages ; posée telle quelle dans la liste qui défile */
function Contenant({ ref, defile, largeur, style, onDefiler, children }: { ref?: React.Ref<React.ComponentRef<typeof ScrollView>>; defile: boolean; largeur: number; style: object; onDefiler?: () => void; children: React.ReactNode }) {
  if (defile) return <View style={[{ width: largeur }, style]}>{children}</View>;
  return (
    <ScrollView ref={ref} style={{ width: largeur }} onScrollBeginDrag={onDefiler} contentContainerStyle={style} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}
