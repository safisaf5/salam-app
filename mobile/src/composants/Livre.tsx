// Affichage « Livre » : les 604 pages du mushaf de Médine (édition 1421), 15 lignes chacune, mot pour mot à leur
// place (glyphes et polices du Complexe du roi Fahd, scripts/construire_livre_hafs.py). On tourne les pages comme un livre arabe,
// ou on les fait défiler de haut en bas (réglage « Tourner les pages / Défiler », src/lib/livre.ts).
// En Warsh : les 604 pages du mushaf Warsh du Complexe (scripts/construire_livre_warsh.py), police UthmanicWarsh.
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, Text, View, type TextStyle } from 'react-native';
import * as Font from 'expo-font';
import { chargerPolice, ecrireWarsh, policePage, policePrete, POLICES_TEXTE } from '../lib/polices';
import { choisirModeLivre, useModeLivre, type ModeLivre } from '../lib/livre';
import { ressources } from '../lib/ressources';
import { C, P, POLICE_WARSH, chiffresArabes } from '../theme';
import { orTexte } from './Marge';
import { BandeauSourate } from './BandeauSourate';
import { bordsTexte, DEPASSE } from './bords';
import { ecrireMot } from './ecriture';
import { colorer, TEINTES } from '../moteur/tajwid';
import { construire, type Mushaf } from '../moteur/mushaf';
import { NB_VERSETS_WARSH } from '../donnees/warsh';

// polices QCF V2 : chaque mot est un glyphe de la police de sa page, [place, glyphe] ; place -1 pour le numéro de
// verset. Lignes [-s] : cartouche de la sourate s ; [0] : basmala.
type LigneV2 = [number, string][] | [number];
const LIVRE2: LigneV2[][] = require('../donnees/livre2.json');
// les mêmes lignes en mots [a, b), pour écrire la page avec la police du texte quand la sienne n'est pas là (hors ligne)
const LIVRE: number[][][] = LIVRE2.map((pg) => pg.map((l) => {
  if (!Array.isArray(l[0])) return l as [number];
  const g = (l as [number, string][]).map((x) => x[0]).filter((x) => x >= 0);
  return [Math.min(...g), Math.max(...g) + 1];
}));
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
const BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
// basmala en Warsh, dans l'écriture du Coran Warsh de l'app (fin du verset 27:30)
const BASMALA_WARSH = '\u0628\u0650\u0633\u0652\u0645\u0650 \u0874\u06EC\u0644\u0644\u0651\u064E\u0647\u0650 \u0874\u06EC\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0874\u06EC\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650';
const ANDROID = Platform.OS === 'android';
/** petit blanc entre deux mots d'une ligne QCF : ces polices n'ont pas d'espace, et celle de secours change de largeur d'un
 *  téléphone à l'autre (0,10 cadratin sur iPhone, 0,2 sur Android). On prend donc celle de la police livrée avec l'app. */
const blanc = (f: number) => <Text style={{ fontFamily: P.normal, fontSize: f * 0.72 }}>{'\u00A0'}</Text>;
const INDEX = LIVRE.map((_, i) => i);
const BAS = 0;    // la barre du bas est hors de la page
const INTERLIGNE = 1.72;  // hauteur d'une ligne en tailles de police : la police du Complexe tient dans 1,7
// le texte de l'app (Tanzil) note le soukoun U+0652 et le zéro des lettres muettes U+06DF ; la police du Complexe
// suit l'écriture du mushaf de Médine : soukoun U+06E1, zéro rond U+0652 (sinon un ◌ s'affiche sur le و de أُو۟لَـٰٓئِكَ)
// Tanzil allonge avec un tatwil avant l'alif suscrit (ـٰ) : la police du Complexe le pose sur la lettre, sinon un trait
// parasite apparaît. Le tanwin suivi du petit mîm bas (ًۭ, idgham/ikhfa) s'écrit en tanwin « ouvert » (U+08F0-08F2).
// signes de pause du mushaf (ج، صلى، قلى, ۛ…), absents du texte phonétique : repris du texte uthmani de Tanzil
const WAQF: Record<string, Record<string, string>> = require('../donnees/waqf.json');
// en Warsh, les mêmes signes reportés mot à mot sur la numérotation Warsh (scripts/traduction_warsh.mjs)
const WAQF_WARSH: Record<string, Record<string, string>> = require('../donnees/waqf_warsh.json');
export const waqf = (s: number, v: number, k: number, r?: string) => (r === 'warsh' ? WAQF_WARSH : WAQF)[`${s}:${v}`]?.[k] ?? '';
export const versQPC = (m: string) => m
  .replace(/\u0652/g, '\u06E1').replace(/\u06DF/g, '\u0652')
  .replace(/\u0640(?=[\u064B-\u0652\u06E1]*\u0670)/g, '')
  .replace(/\u0640(?:\u064E\u0654|\u0654\u064E)\u0627/g, '\u0623\u0653')   // ٱلۡـَٔاخِرَةِ → ٱلۡأٓخِرَةِ, comme le texte du Complexe
  .replace(/\u064B\u06ED/g, '\u08F0').replace(/\u064C\u06ED/g, '\u08F1').replace(/\u064D\u06ED/g, '\u08F2');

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
  paysage?: boolean;                              // à l'horizontale : la page défile en hauteur, le texte suit la largeur
  onDefiler?: () => void;                         // début d'un défilement (pour cacher les barres)
  riwaya?: 'hafs' | 'warsh';                      // Warsh : mushaf Warsh du Complexe, places du Coran Warsh
}

const NB_PAGES = 604;
// défilement : l'en-tête de chaque page (filet et numéro) en plus de ses 15 lignes
const HAUT_PAGE = 6, BAS_PAGE = 34;

export function Livre(props: Props) {
  const { largeur, page, onPage, marge, version, tajwid = false, paysage = false, onDefiler, riwaya = 'hafs' } = props;
  const mode = useModeLivre();
  const defiler = mode === 'defiler';
  const liste = useRef<FlatList<number>>(null);
  const affichee = useRef(page);
  // taille du texte : une ligne du mushaf doit tenir dans la largeur, et les 15 lignes au-dessus du micro
  const [hauteur, setHauteur] = useState(0);
  const parLargeur = (largeur - 24) / 17.2;
  // la barre du bas (en verre sur iOS 26) passe par-dessus le Livre : les 15 lignes tiennent au-dessus d'elle
  const hUtile = Math.max(0, hauteur - marge);
  const parHauteur = hauteur && !paysage && !defiler ? (hUtile - BAS - 30) / (15 * INTERLIGNE) : parLargeur;
  const fs = Math.max(14, Math.floor(Math.min(paysage ? 44 : 30, parLargeur, parHauteur)));
  // défilement : toutes les pages ont la même hauteur (liste virtualisée sans mesure), lignes réglées sur la largeur
  const hLigne = Math.round(fs * 1.8);
  const hPage = HAUT_PAGE + 15 * hLigne + BAS_PAGE;
  const pas = defiler ? hPage : largeur;
  const offsetDe = (p: number) => (p - 1) * pas;
  // polices des pages voisines chargées à l'approche (Hafs : une police par page)
  const prevenir = (p: number) => {
    if (riwaya !== 'hafs') return;
    for (const q of [p, p + 1, p - 1, p + 2]) if (q >= 1 && q <= NB_PAGES) {
      const { famille, url } = policePage(q, tajwid);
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
  // au montage (ouverture, changement de lecture ou de mode), la liste ne tient pas toujours initialScrollIndex :
  // on se recale sur la page voulue une fois la mise en page faite
  useEffect(() => {
    const caler = () => liste.current?.scrollToOffset({ offset: offsetDe(affichee.current), animated: false });
    prevenir(affichee.current);
    requestAnimationFrame(caler);
    const t = setTimeout(caler, 300);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // l'écran tourne : la largeur d'une page change, on se replace sur la page affichée
  const pasAvant = useRef(pas);
  const tourne = useRef(false);            // pendant la rotation, la position lue par le défilement est fausse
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
  const finDefilement = (y: number) => {
    if (tourne.current) return;
    const p = Math.min(NB_PAGES, Math.max(1, Math.floor((y + (defiler ? hauteur / 3 : largeur / 2)) / pas) + 1));
    if (p !== affichee.current) { affichee.current = p; onPage(p); }
  };
  const prevenirRef = useRef(prevenir); prevenirRef.current = prevenir;
  const vues = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    for (const v of viewableItems) if (v.index != null) prevenirRef.current(v.index + 1);
  });
  const rendre = ({ item: i }: { item: number }) => {
    const n = i + 1;
    const commun = { n, mushaf: props.mushaf, largeur, fs, hauteur: hUtile, styleMot: props.styleMot, onMot: props.onMot, onVerset: props.onVerset, marque: props.marque, marge, version, tajwid, onDefiler, paysage,
      hLigne: defiler ? hLigne : undefined };
    const contenu = riwaya === 'warsh' ? <PageWarsh {...commun} /> : <PageQCF {...commun} />;
    if (!defiler) return contenu;
    return (
      <View style={{ height: hPage, width: largeur, paddingTop: HAUT_PAGE }}>
        <View style={{ height: 15 * hLigne, justifyContent: 'center' }}>{contenu}</View>
        <View style={{ height: BAS_PAGE, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: C.trait }} />
          <Text style={{ fontFamily: P.demi, fontSize: 12, color: C.pale }}>{n}</Text>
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
      getItemLayout={(_, i) => ({ length: pas, offset: pas * i, index: i })}
      windowSize={defiler ? 5 : 3}
      initialNumToRender={defiler ? 2 : 1}
      maxToRenderPerBatch={2}
      removeClippedSubviews={defiler}
      contentContainerStyle={defiler ? { paddingBottom: marge + 60 } : undefined}
      keyExtractor={(i) => String(i)}
      extraData={[version, tajwid, paysage, hLigne]}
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

type PropsPage = { n: number; mushaf: Mushaf; largeur: number; fs: number; hauteur: number; styleMot: Props['styleMot']; onMot: Props['onMot']; onVerset?: Props['onVerset']; marque?: Props['marque']; marge: number; version: unknown; tajwid: boolean;
  onDefiler?: () => void; paysage: boolean; hLigne?: number };

const Page = memo(function Page({ n, mushaf, largeur, fs, hauteur, styleMot, onMot, onVerset, marque, marge, tajwid, hLigne }: PropsPage) {
  const lignes = LIVRE[n - 1];
  const centre = n <= 2;   // Al-Fatiha et le début d'Al-Baqara : lignes courtes, centrées
  // les 15 lignes remplissent la hauteur, comme une page de mushaf ; jamais plus serrées que la police ne le permet
  const h = hLigne ?? Math.max(Math.round(fs * INTERLIGNE), Math.floor((hauteur - 30) / 15));
  const police = policePrete(POLICE_LIVRE);
  const st = useMemo(() => ({ fontFamily: police, fontSize: fs, color: C.texte } as TextStyle), [fs, police]);
  // largeur naturelle de chaque ligne (mots collés), mesurée une fois : comme dans un mushaf imprimé, chaque ligne
  // remplit la largeur par la taille des lettres plutôt que par de grands blancs entre les mots
  const [nat, setNat] = useState<Record<string, number>>({});
  const dispo = largeur - 24;
  return (
    <Contenant defile={!!hLigne} largeur={largeur} style={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: hLigne ? 0 : marge }}>
      {lignes.map((l, k) => {
        if (l.length === 1 && l[0] < 0) {
          const s = SOURATES[-l[0] - 1];
          return (
            <View key={k} style={{ height: h, justifyContent: 'center', alignItems: 'center' }}>
              <BandeauSourate n={s.n} nom={s.ar} versets={s.versets} hauteur={Math.max(h - 8, Math.round(fs * 1.7))} />
            </View>
          );
        }
        if (l.length === 1) {
          return <View key={k} style={{ height: h, justifyContent: 'center' }}><Text style={[st, { textAlign: 'center' }]}>{BASMALA}</Text></View>;
        }
        const [a, b] = l;
        const cle = `${police}:${fs}:${k}`, w0 = nat[cle];
        // taille de cette ligne : un blanc d'un quart de lettre entre les mots, le reste comblé en grossissant un peu
        // le texte (18 % au plus) ; une ligne trop longue est réduite au lieu de déborder
        let nMots = b - a;   // mots et numéros de versets de la ligne
        for (let g = a; g < b; g++) if (mushaf.mots[g].mot.k === mushaf.mots[g].mot.verset.t.length - 1) nMots++;
        const f = w0 && !centre ? Math.min(fs * 1.18, fs * (dispo - fs * 0.25 * (nMots - 1)) / w0) : fs;
        const bd = bordsTexte(f, ANDROID), sl = [f !== fs ? { fontSize: f } : null, bd.style];
        const items: React.ReactElement[] = [];
        for (let g = a; g < b; g++) {
          const m = mushaf.mots[g];
          const sm = styleMot(g), t = versQPC(m.mot.verset.t[m.mot.k]) + waqf(m.mot.verset.s, m.mot.verset.v, m.mot.k);
          // un mot déjà coloré par la récitation (lu, faute, conseil, caché) garde sa couleur ; sinon les couleurs du tajwid
          const parts = tajwid && !(sm && sm.color) ? colorer(m.mot.verset, m.mot.k, t) : null;
          items.push(<Text key={g} suppressHighlighting onPress={() => onMot(g)} onLongPress={() => onVerset?.(g)} style={[st, sl, sm]}>
            {bd.avant}{parts && parts.length > 1 ? parts.map((x, i) => x.c ? <Text key={i} style={{ color: TEINTES[x.c] }}>{x.t}</Text> : x.t) : t}{bd.apres}</Text>);
          if (m.mot.k === m.mot.verset.t.length - 1) {
            items.push(<Text key={`v${g}`} onPress={() => onVerset?.(g)} style={[st, sl, { color: marque?.(g) ? orTexte() : C.cobalt }]}>{bd.avant + '۝' + chiffresArabes(m.v) + bd.apres}</Text>);
          }
        }
        if (!w0 && !centre) {
          // premier passage : mots collés, pour mesurer la ligne
          return (
            <View key={k} style={{ height: h, justifyContent: 'center', alignItems: 'flex-end', opacity: 0 }}>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center' }}
                onLayout={(e) => { const w = e.nativeEvent.layout.width; setNat((o) => (o[cle] ? o : { ...o, [cle]: w })); }}>
                {items}
              </View>
            </View>
          );
        }
        return (
          <View key={k} style={{ height: h, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: centre ? 'center' : 'space-between', gap: centre ? fs * 0.3 : 0 }}>
            {items}
          </View>
        );
      })}
      {!hLigne && <Text style={{ fontFamily: P.demi, fontSize: 12, color: C.pale, textAlign: 'center', marginTop: 6 }}>{n}</Text>}
    </Contenant>
  );
});

/** page dessinée avec la police de cette page : chaque ligne remplit la largeur comme dans le mushaf imprimé.
 *  Sans tajwid, QCF V2 (noir) ; avec tajwid, QCF V4 (mêmes glyphes, couleurs du tajwid dessinées dans la police). */
const PageQCF = memo(function PageQCF(props: PropsPage) {
  const { n, largeur, fs, hauteur, styleMot, onMot, onVerset, marque, marge, tajwid, onDefiler, paysage, hLigne } = props;
  const lignes = LIVRE2[n - 1];
  const centre = n <= 2;
  const { famille, url } = policePage(n, tajwid);
  const [charge, setCharge] = useState<string | null>(() => (Font.isLoaded(famille) ? famille : null));
  const pret = charge === famille || Font.isLoaded(famille);
  const [echec, setEchec] = useState<string | null>(null);   // hors ligne et police jamais téléchargée
  useEffect(() => {
    if (pret) return;
    let vivant = true;
    // une page seulement traversée (défilement rapide) ne télécharge pas sa police
    const t = setTimeout(() => chargerPolice(famille, url).then(() => { if (vivant) setCharge(famille); }).catch(() => { if (vivant) setEchec(famille); }), 200);
    return () => { vivant = false; clearTimeout(t); };
  }, [famille]);
  /** dernier mot avant le numéro de verset i de la ligne k (le numéro peut ouvrir une ligne) */
  const avantNumero = (k: number, i: number) => {
    for (let l = k; l >= 0; l--) {
      if (!Array.isArray(lignes[l][0])) return -1;
      const m = lignes[l] as [number, string][];
      for (let j = l === k ? i - 1 : m.length - 1; j >= 0; j--) if (m[j][0] >= 0) return m[j][0];
    }
    return -1;
  };
  // largeur naturelle de chaque ligne à la taille fs, puis une seule taille pour toute la page : la ligne la plus
  // longue remplit la largeur, les autres sont justifiées par de petits blancs, comme sur le papier
  const [nat, setNat] = useState<Record<string, number>>({});
  const dispo = largeur - 24;
  const mesurees = lignes.map((l, k) => (Array.isArray(l[0]) ? nat[`${famille}:${fs}:${k}`] : 0));
  const tout = pret && mesurees.every((w) => w !== undefined);
  const maxi = Math.max(1, ...mesurees.map((w) => w ?? 0));
  // défilement : hauteur de ligne fixe, le texte n'y grandit pas au-delà
  const f0 = tout && !centre ? Math.floor(fs * (dispo * 0.985) / maxi * 10) / 10 : fs;
  const f = hLigne ? Math.min(f0, Math.floor(hLigne / 1.62 * 10) / 10) : f0;
  const h = hLigne ?? (paysage ? Math.round(f * 1.75) : Math.max(Math.round(f * 1.62), Math.floor((hauteur - 30) / 15)));
  // marge haute et basse, rendue aussitôt : sans elle, iOS coupe les signes les plus hauts et les queues les plus basses
  const deb = Math.ceil(f * DEPASSE.qcf);
  const st = { fontFamily: famille, fontSize: f } as TextStyle;
  // police de la page introuvable (hors ligne, serveur muet) : la page est écrite avec la police Hafs du Complexe
  if (!pret && echec === famille) return <Page {...props} />;
  if (!pret) return <View style={{ width: largeur }} />;
  return (
    <Contenant defile={!!hLigne} largeur={largeur} onDefiler={onDefiler} style={{ paddingHorizontal: 12, paddingTop: paysage && !hLigne ? 70 : 4, paddingBottom: hLigne ? 0 : paysage ? 100 : marge }}>
      {lignes.map((l, k) => {
        if (!Array.isArray(l[0])) {
          const x = l[0] as number;
          if (x < 0) {
            const so = SOURATES[-x - 1];
            return (
              <View key={k} style={{ height: h, justifyContent: 'center', alignItems: 'center' }}>
                <BandeauSourate n={so.n} nom={so.ar} versets={so.versets} hauteur={Math.max(h - 8, Math.round(fs * 1.7))} />
              </View>
            );
          }
          return <View key={k} style={{ height: h, justifyContent: 'center' }}><Text style={{ fontFamily: policePrete(POLICE_LIVRE), fontSize: fs, color: C.texte, textAlign: 'center' }}>{BASMALA}</Text></View>;
        }
        const mots = l as [number, string][];
        const cle = `${famille}:${fs}:${k}`;
        if (!tout && !centre) {   // premier passage : mots collés, pour mesurer la ligne
          return (
            <View key={k} style={{ height: Math.round(fs * 1.62), justifyContent: 'center', alignItems: 'flex-end', opacity: 0 }}>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center' }}
                onLayout={(e) => { const w = e.nativeEvent.layout.width; setNat((o) => (o[cle] ? o : { ...o, [cle]: w })); }}>
                {mots.map(([, c], i) => <Text key={i} style={st}>{i ? blanc(fs) : null}{c}</Text>)}
              </View>
            </View>
          );
        }
        // la ligne entière est un seul texte, large comme la page : un mot dans sa propre boîte y serait rogné (jusqu'à 1,8
        // cadratin pour ٱلرَّحۡمَٰنِ, dessiné pour passer sous le mot suivant). Elle remplit la largeur par la taille des lettres,
        // à quelques pour cent près, et non par des blancs.
        const w = mesurees[k]! * f / fs, plein = dispo * 0.985;
        const fk = centre || w < plein * 0.8 ? f : Math.floor(Math.min(f * 1.08, f * plein / w) * 20) / 20;
        return (
          <View key={k} style={{ height: h, justifyContent: 'center', marginHorizontal: -12 }}>
            <Text style={{ fontFamily: famille, fontSize: fk, color: C.texte, textAlign: 'center', paddingVertical: deb, marginVertical: -deb }}>
              {mots.map(([g, c], i) => {
                const fin = g >= 0 ? g : avantNumero(k, i), esp = i ? blanc(fk) : null;
                return g >= 0
                  ? <Text key={i} suppressHighlighting onPress={() => onMot(g)} onLongPress={() => onVerset?.(g)} style={styleMot(g)}>{esp}{c}</Text>
                  : <Text key={i} onPress={() => { if (fin >= 0) onVerset?.(fin); }} style={{ color: fin >= 0 && marque?.(fin) ? orTexte() : C.cobalt }}>{esp}{c}</Text>;
              })}
            </Text>
          </View>
        );
      })}
      {!hLigne && <Text style={{ fontFamily: P.demi, fontSize: 12, color: C.pale, textAlign: 'center', marginTop: 6 }}>{n}</Text>}
    </Contenant>
  );
});

/** une page : défile seule en hauteur quand on tourne les pages ; posée telle quelle dans la liste qui défile */
function Contenant({ defile, largeur, style, onDefiler, children }: { defile: boolean; largeur: number; style: object; onDefiler?: () => void; children: React.ReactNode }) {
  if (defile) return <View style={[{ width: largeur }, style]}>{children}</View>;
  return (
    <ScrollView style={{ width: largeur }} onScrollBeginDrag={onDefiler} contentContainerStyle={style} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

/** page du mushaf Warsh avec la police UthmanicWarsh du Complexe : comme sur le papier, une seule taille de texte par
 *  page (la ligne la plus longue remplit la largeur) et les lignes pleines justifiées. Le texte est celui de l'app,
 *  avec les signes de pause Warsh ; numéros de versets Warsh. */
const PageWarsh = memo(function PageWarsh({ n, mushaf, largeur, fs, hauteur, styleMot, onMot, onVerset, marque, marge, tajwid, onDefiler, paysage, hLigne }: PropsPage) {
  const lignes = LIVRE_WARSH[n - 1];
  const centre = n <= 2;
  const [pret, setPret] = useState(() => Font.isLoaded(POLICE_WARSH));
  const [echec, setEchec] = useState(false);
  const essayer = () => {
    setEchec(false);
    chargerPolice(POLICE_WARSH, POLICES_TEXTE[POLICE_WARSH]).then(() => setPret(true), () => setEchec(true));
  };
  useEffect(() => { if (!pret) essayer(); }, []);
  const [nat, setNat] = useState<Record<string, number>>({});
  const dispo = largeur - 24;
  const mesurees = lignes.map((l, k) => (l.length === 2 ? nat[`${fs}:${k}`] : 0));
  const tout = pret && mesurees.every((w) => w !== undefined);
  // la ligne la plus longue garde un blanc de 0,2 cadratin entre ses mots : sans lui, ils se touchent (4:1)
  const cadratins = Math.max(1, ...lignes.map((l, k) => {
    if (l.length !== 2 || !mesurees[k]) return 0;
    let blancs = l[1] - l[0] - 1;   // entre les mots et les numéros de versets
    for (let g = l[0]; g < l[1]; g++) if (mushaf.mots[g].mot.k === mushaf.mots[g].mot.verset.t.length - 1) blancs++;
    return mesurees[k]! / fs + 0.2 * blancs;
  }));
  const f0 = tout && !centre ? Math.floor(dispo / cadratins * 10) / 10 : fs;
  // les 15 lignes tiennent dans la hauteur (page tournée, à la verticale) ou dans la hauteur fixe du défilement
  const parHauteur = hLigne ? hLigne / 1.7 : hauteur && !paysage ? (hauteur - 30) / (15 * 1.7) : 1e9;
  const f = Math.min(f0, fs * 1.25, Math.floor(parHauteur * 10) / 10);
  const h = hLigne ?? (paysage ? Math.round(f * 1.85) : Math.max(Math.round(f * 1.7), Math.floor((hauteur - 30) / 15)));
  // la police déborde un peu de la chasse des lettres en fin de mot (voir bords.ts)
  const bd = bordsTexte(f, ANDROID);
  const st = { fontFamily: POLICE_WARSH, fontSize: f, color: C.texte, ...bd.style } as TextStyle;
  if (!pret) {
    return (
      <View style={{ width: largeur, height: hLigne ? 15 * hLigne : undefined, flex: hLigne ? undefined : 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
        {echec ? (
          <>
            <Text style={{ fontFamily: P.normal, fontSize: 14, color: C.doux, textAlign: 'center' }}>La police Warsh du Complexe du roi Fahd n’a pas pu être téléchargée.</Text>
            <Pressable onPress={essayer} accessibilityRole="button" style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: C.fondDoux }}>
              <Text style={{ fontFamily: P.demi, fontSize: 14, color: C.cobalt }}>Réessayer</Text>
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }
  return (
    <Contenant defile={!!hLigne} largeur={largeur} onDefiler={onDefiler} style={{ paddingHorizontal: 12, paddingTop: paysage && !hLigne ? 70 : 4, paddingBottom: hLigne ? 0 : paysage ? 100 : marge }}>
      {lignes.map((l, k) => {
        if (l.length === 1) {
          if (l[0] < 0) {
            const so = SOURATES[-l[0] - 1];
            return (
              <View key={k} style={{ height: h, justifyContent: 'center', alignItems: 'center' }}>
                <BandeauSourate n={so.n} nom={so.ar} versets={NB_VERSETS_WARSH[so.n - 1]} hauteur={Math.max(h - 8, Math.round(fs * 1.7))} />
              </View>
            );
          }
          return (
            <View key={k} style={{ height: h, justifyContent: 'center' }}>
              <Text style={{ fontFamily: POLICE_WARSH, fontSize: fs, color: C.texte, textAlign: 'center' }} numberOfLines={1}>{ecrireWarsh(BASMALA_WARSH)}</Text>
            </View>
          );
        }
        const [a, b] = l;
        const items: React.ReactElement[] = [];
        for (let g = a; g < b; g++) {
          const m = mushaf.mots[g];
          const vs = m.mot.verset;
          const sm = styleMot(g), t = vs.t[m.mot.k] + waqf(vs.s, vs.v, m.mot.k, 'warsh');
          const parts = tajwid && !(sm && sm.color) ? colorer(vs, m.mot.k, t) : null;
          items.push(<Text key={g} suppressHighlighting onPress={() => onMot(g)} onLongPress={() => onVerset?.(g)} style={[st, sm]}>
            {bd.avant}{parts && parts.length > 1 ? parts.map((x, i) => x.c ? <Text key={i} style={{ color: TEINTES[x.c] }}>{ecrireMot('warsh', x.t)}</Text> : <React.Fragment key={i}>{ecrireMot('warsh', x.t)}</React.Fragment>) : ecrireMot('warsh', t)}{bd.apres}</Text>);
          if (m.mot.k === vs.t.length - 1) items.push(<Text key={`v${g}`} onPress={() => onVerset?.(g)} style={[st, { color: marque?.(g) ? orTexte() : C.cobalt }]}>{bd.avant + ecrireWarsh('\u06DD' + chiffresArabes(m.v)) + bd.apres}</Text>);
        }
        const cle = `${fs}:${k}`;
        if (!tout && !centre) {
          // premier passage : mots collés, pour mesurer la ligne
          return (
            <View key={k} style={{ height: Math.round(fs * 1.7), justifyContent: 'center', alignItems: 'flex-end', opacity: 0 }}>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center' }}
                onLayout={(e) => { const w = e.nativeEvent.layout.width; setNat((o) => (o[cle] ? o : { ...o, [cle]: w })); }}>
                {items}
              </View>
            </View>
          );
        }
        // ligne courte (fin de sourate seulement : une cartouche suit, ici ou en haut de la page d'après) : mots serrés à
        // droite, sans grands blancs ; toutes les autres vont jusqu'au bord
        const suivante = lignes[k + 1] ?? LIVRE_WARSH[n]?.[0];
        const courte = !centre && (!suivante || suivante.length === 1) && mesurees[k]! * (f / fs) < dispo * 0.8;
        return (
          <View key={k} style={{ height: h, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: centre ? 'center' : courte ? 'flex-start' : 'space-between', gap: centre || courte ? f * 0.3 : 0 }}>
            {items}
          </View>
        );
      })}
      {!hLigne && <Text style={{ fontFamily: P.demi, fontSize: 12, color: C.pale, textAlign: 'center', marginTop: 6 }}>{n}</Text>}
    </Contenant>
  );
});
