// Polices chargées depuis les sites qui les publient, gardées dans les documents de l'app après le premier
// téléchargement (ensuite tout marche hors ligne). Seule Hanken Grotesk (interface) est livrée avec l'app.
import * as Font from 'expo-font';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { woffEnTtf } from '../../modules/salam-studio';
import { versWarshV21 } from '../moteur/ecriture';
import { repeindre } from '../moteur/palette';
import { MADD_DEUX, TEINTES } from '../moteur/tajwid';
import { C } from '../theme';

const QCF = 'https://static.qurancdn.com/fonts/quran/hafs';
const QCF4 = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/ttf';
// jusqu'au 01.01.2027 : fonts.qurancomplex.gov.sa, qui renvoie maintenant une page web à la place des polices
const COMPLEXE = 'https://qurancomplex.gov.sa/fonts';

/** polices du texte coranique, chargées au démarrage */
export const POLICES_TEXTE: Record<string, string> = {
  KFGQPCHafs: `${COMPLEXE}/hafs-3.0.woff`,             // Complexe du roi Fahd, Hafs 3.0
  UthmanicWarsh: `${COMPLEXE}/warsh-3.0.woff`,         // Complexe du roi Fahd, Warsh 3.0
  AmiriQuran: 'https://fonts.gstatic.com/s/amiriquran/v19/_Xmo-Hk0rD6DbUL4_vH8Zq5t.ttf',
};

/** police d'une page du mushaf : QCF V2 (noir) ou V4 (couleurs du tajwid dessinées dans la police) ; uni : la V4 d'une seule couleur, pour
 *  que les mots restent à leur place quand on cache le texte, et sans rien télécharger de plus */
export function policePage(n: number, tajwid: boolean, uni = false): { famille: string; url: string } {
  return tajwid
    ? { famille: `QCF4_${n}_${uni ? 'uni' : C.sombre ? 'nuit' : 'jour'}`, url: `${QCF4}/p${n}.ttf` }
    : { famille: `QCF${n}`, url: `${QCF}/v2/ttf/p${n}.ttf` };
}
/** une page colorée : la police téléchargée est repeinte avec les teintes du thème, dans le cache */
async function pageColoree(famille: string, url: string): Promise<string> {
  const [, page, moment] = famille.match(/^(QCF4_\d+)_(nuit|jour|uni)$/)!, teintes = { ...TEINTES, deux: MADD_DEUX.c, fleuron: '#c9a24a' };
  const source = await telecharger(page, url), cache = new Directory(Paths.cache, 'mushaf-colore-4');
  if (!cache.exists) cache.create({ intermediates: true });
  const f = new File(cache, `${page}_${moment}.ttf`);
  if (!f.exists || f.size !== source.size) {
    // écrite à côté puis mise en place : une écriture coupée ne laisse pas une demi-police
    const tmp = new File(cache, `${page}_${moment}.part`);
    if (tmp.exists) tmp.delete();
    tmp.writeSync(repeindre(source.bytesSync(), moment === 'uni' ? null : teintes, moment === 'uni' ? 'UNIE' : moment === 'nuit' ? 'NUIT' : 'JOUR'));
    if (f.exists) f.delete();
    tmp.moveSync(f);
  }
  return f.uri;
}

const dossier = new Directory(Paths.document, 'polices');
const enCours: Record<string, Promise<void>> = {};

/** ce fichier est-il une police ? Un serveur déplacé peut répondre par une page web, avec un code de réussite : gardée comme
 *  police, elle laissait le texte du Coran dans la police du téléphone, et n'était jamais redemandée (vu le 01.01.2027) */
function estPolice(f: File): boolean {
  try {
    const h = f.open();
    try { return ['wOFF', 'wOF2', 'OTTO', 'true', 'ttcf', '\u0000\u0001\u0000\u0000'].includes(String.fromCharCode(...h.readBytesSync(4))); } finally { h.close(); }
  } catch { return false; }
}

/** télécharge un fichier de police une seule fois (gardé sous ce nom dans les documents de l'app) */
async function telecharger(nom: string, url: string): Promise<File> {
  if (!dossier.exists) dossier.create({ intermediates: true });
  const woff = Platform.OS === 'android' && url.endsWith('.woff');   // Android ne lit pas le WOFF
  const ext = woff ? 'ttf' : url.split('.').pop() ?? 'ttf';
  const fichier = new File(dossier, `${nom}.${ext}`);
  if (fichier.exists && fichier.size > 0 && estPolice(fichier)) return fichier;
  if (fichier.exists) fichier.delete();
  const tmp = new File(dossier, `${nom}.part`);
  if (tmp.exists) tmp.delete();
  await File.downloadFileAsync(url, tmp);
  if (!estPolice(tmp)) { tmp.delete(); throw new Error(`pas une police : ${url}`); }
  if (woff) { await woffEnTtf(tmp.uri, fichier.uri); tmp.delete(); } else tmp.moveSync(fichier);
  return fichier;
}

/** télécharge la police une seule fois puis l'enregistre sous ce nom de famille */
export function chargerPolice(famille: string, url: string): Promise<void> {
  if (Font.isLoaded(famille)) return Promise.resolve();
  if (famille === 'UthmanicWarsh') return chargerWarsh();
  if (!enCours[famille]) {
    enCours[famille] = (async () => {
      try { await Font.loadAsync({ [famille]: famille.startsWith('QCF4_') ? await pageColoree(famille, url) : (await telecharger(famille, url)).uri }); }
      catch (e) {
        // la police Hafs du texte a une copie de secours, un peu plus ancienne (V22)
        if (famille !== 'KFGQPCHafs') throw e;
        await Font.loadAsync({ [famille]: (await telecharger('KFGQPCHafs-secours', HAFS_GITHUB)).uri });
      }
    })();
    enCours[famille].catch(() => { delete enCours[famille]; });   // hors ligne : on réessaiera
  }
  return enCours[famille];
}

// Warsh : la police 3.0 du Complexe écrit le texte Warsh de l'app (caractères Unicode 14 : ࡰ ࡲ ࡴ, tanwin ࣰ ࣱ ࣲ…).
// Quand son site ne répond pas (il était muet le 18.12.2026), on prend UthmanicWarsh V21 du même Complexe, copiée sur
// GitHub (nuqayah/qpc-fonts), sous le même nom de famille. Elle date d'avant ces caractères : le texte est alors
// réécrit à l'affichage comme dans les données Warsh du Complexe (alif + voyelle + signe, ٗ ٞ ٖ pour les tanwin) ;
// 99,5 % des mots sont alors identiques à ces données. La v10 de thetruetruth/quran-data-kfgqpc ne convient pas :
// sur iOS, la plupart des voyelles brèves n'y apparaissent pas.
const HAFS_GITHUB = 'https://raw.githubusercontent.com/nuqayah/qpc-fonts/HEAD/text-mushafs/UthmanicHafs_V22/uthmanic_hafs_v22.ttf';
const WARSH_GITHUB = 'https://raw.githubusercontent.com/nuqayah/qpc-fonts/HEAD/text-mushafs/UthmanicWarsh_V21/UthmanicWarsh%20V21.ttf';
let warshAncien = false;
function chargerWarsh(): Promise<void> {
  if (!enCours.UthmanicWarsh) {
    enCours.UthmanicWarsh = (async () => {
      try {
        const v3 = telecharger('UthmanicWarsh', POLICES_TEXTE.UthmanicWarsh);
        v3.catch(() => {});
        const f = await Promise.race([v3, new Promise<never>((_, non) => setTimeout(() => non(new Error('délai')), 4000))]);
        await Font.loadAsync({ UthmanicWarsh: f.uri });
      } catch {
        const f = await telecharger('UthmanicWarsh-v21', WARSH_GITHUB);
        warshAncien = true;
        await Font.loadAsync({ UthmanicWarsh: f.uri });
      }
    })();
    enCours.UthmanicWarsh.catch(() => { delete enCours.UthmanicWarsh; });
  }
  return enCours.UthmanicWarsh;
}
/** la police de secours est un peu plus large par endroits : on lui garde une marge */
export const warshDeSecours = () => warshAncien;
/** texte Warsh tel que la police chargée l'écrit (rien ne change avec la police 3.0 du Complexe) */
export const ecrireWarsh = (t: string) => (warshAncien ? versWarshV21(t) : t);
const EXT_WOFF = Platform.OS === 'android' ? 'ttf' : 'woff';
/** fichier de la police du texte de cette lecture, pour la vidéo partagée (en Warsh, celle qui est vraiment chargée) */
export const policeTexteLocale = (riwaya: string) => new File(dossier, riwaya === 'warsh' ? (warshAncien ? 'UthmanicWarsh-v21.ttf' : `UthmanicWarsh.${EXT_WOFF}`) : `KFGQPCHafs.${EXT_WOFF}`);
/** même chose, seulement pour un texte de cette lecture */
export const ecrire = (riwaya: string | undefined, t: string) => (riwaya === 'warsh' ? ecrireWarsh(t) : t);

// ---------- polices du texte arrivées ou non ----------
/** nom de la police si elle est chargée, sinon rien (police du système). À utiliser pour tout texte affiché dès l'ouverture :
 *  iOS et Android gardent en mémoire la largeur d'un texte mesuré avec ce nom, même si la police n'était pas encore là. Au
 *  premier lancement avec une connexion lente, les mots restaient alors espacés comme avec la police du système. */
export const policePrete = (famille: string): string | undefined => (Font.isLoaded(famille) ? famille : undefined);
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
const textePret = () => Object.keys(POLICES_TEXTE).every((f) => Font.isLoaded(f));
/** toutes les polices du texte sont là (faux tant qu'un premier lancement s'est fait hors ligne) */
export const usePolicesTexte = () => useSyncExternalStore(abonner, textePret);
let reprise: ReturnType<typeof setTimeout> | null = null;
/** ce qui manque est redemandé toutes les 20 s, jusqu'à ce que le réseau revienne */
function reprendrePolices() {
  if (reprise || textePret()) return;
  reprise = setTimeout(async () => {
    reprise = null;
    await Promise.allSettled(Object.entries(POLICES_TEXTE).map(([f, u]) => chargerPolice(f, u)));
    if (textePret()) prevenir(); else reprendrePolices();
  }, 20000);
}

// ---------- tout le mushaf hors ligne ----------
export const NB_PAGES = 604;
/** taille du téléchargement complet, en Mo (estimée sur quelques pages) */
export const MUSHAF_MO = { false: 190, true: 165 } as const;
export interface EtatMushaf { faites: number; octets: number; enCours: boolean; echec: boolean }
const etats: Partial<Record<string, EtatMushaf>> = {}, tours: Partial<Record<string, number>> = {};
const cleM = (tajwid: boolean) => String(tajwid);
const fichierDe = (famille: string) => famille.replace(/_(nuit|jour|uni)$/, '');
/** pages déjà sur le téléphone : nom du fichier → octets */
function pagesGardees(tajwid: boolean): Map<string, number> {
  const noms = tajwid ? /^QCF4_\d+\.ttf$/ : /^QCF\d+\.ttf$/, pages = new Map<string, number>();
  try {
    if (dossier.exists) for (const f of dossier.list()) if (f instanceof File && noms.test(f.name)) { const n = f.size; if (n > 0) pages.set(f.name, n); }
  } catch { /* dossier illisible : rien de gardé */ }
  return pages;
}
const etatMushaf = (tajwid: boolean): EtatMushaf => {
  const k = cleM(tajwid);
  if (!etats[k]) { const p = pagesGardees(tajwid); etats[k] = { faites: p.size, octets: [...p.values()].reduce((a, n) => a + n, 0), enCours: false, echec: false }; }
  return etats[k]!;
};
export const useMushafHorsLigne = (tajwid: boolean) => useSyncExternalStore(abonner, () => etatMushaf(tajwid));
const changerMushaf = (tajwid: boolean, e: Partial<EtatMushaf>) => { etats[cleM(tajwid)] = { ...etatMushaf(tajwid), ...e }; prevenir(); };
export const arreterMushaf = (tajwid: boolean) => { tours[cleM(tajwid)] = (tours[cleM(tajwid)] ?? 0) + 1; changerMushaf(tajwid, { enCours: false }); };
/** des pages ont pu arriver en lisant : les compter de nouveau */
export function relireMushaf() { for (const k of Object.keys(etats)) if (!etats[k]!.enCours) delete etats[k]; prevenir(); }
/** efface les pages téléchargées ; une page déjà affichée reste lisible jusqu'à la fermeture de l'app */
export function supprimerMushaf(tajwid: boolean) {
  arreterMushaf(tajwid);
  for (const nom of pagesGardees(tajwid).keys()) try { new File(dossier, nom).delete(); } catch { /* elle sera recomptée */ }
  delete etats[cleM(tajwid)]; prevenir();
}
/** télécharge les polices des 604 pages, quatre à la fois ; reprend là où l'on s'était arrêté */
export async function telechargerMushaf(tajwid: boolean) {
  const k = cleM(tajwid);
  if (etatMushaf(tajwid).enCours) return;
  delete etats[k];                                // des pages ont pu arriver en lisant
  changerMushaf(tajwid, { enCours: true, echec: false });
  const moi = (tours[k] = (tours[k] ?? 0) + 1), noms = pagesGardees(tajwid);
  const reste = Array.from({ length: NB_PAGES }, (_, i) => policePage(i + 1, tajwid)).filter((p) => !noms.has(`${fichierDe(p.famille)}.ttf`));
  let rates = 0;                                  // échecs d'affilée : le réseau est parti
  const un = async () => {
    for (let p = reste.shift(); p; p = reste.shift()) {
      try {
        const f = await telecharger(fichierDe(p.famille), p.url);
        if (moi !== tours[k]) { relireMushaf(); return; }   // arrêté entre-temps
        rates = 0; const e = etatMushaf(tajwid); changerMushaf(tajwid, { faites: e.faites + 1, octets: e.octets + f.size });
      } catch {
        if (moi !== tours[k]) return;
        if (++rates >= 4) { arreterMushaf(tajwid); changerMushaf(tajwid, { echec: true }); return; }
        reste.push(p);
      }
    }
  };
  await Promise.all([un(), un(), un(), un()]);
  if (moi === tours[k]) changerMushaf(tajwid, { enCours: false });
}

/** polices du texte : attend au plus `delai` ms (hors ligne au premier lancement, l'app s'ouvre quand même) */
export function chargerPolicesTexte(delai = 8000): Promise<void> {
  const tout = Promise.allSettled(Object.entries(POLICES_TEXTE).map(([f, u]) => chargerPolice(f, u))).then(() => { if (textePret()) prevenir(); else reprendrePolices(); });
  return Promise.race([tout, new Promise<void>((ok) => setTimeout(ok, delai))]);
}
