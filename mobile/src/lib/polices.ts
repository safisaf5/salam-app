// Polices chargées depuis les sites qui les publient, gardées dans les documents de l'app après le premier
// téléchargement (ensuite tout marche hors ligne). Seule Hanken Grotesk (interface) est livrée avec l'app.
import * as Font from 'expo-font';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { woffEnTtf } from '../../modules/salam-studio';

const QCF = 'https://static.qurancdn.com/fonts/quran/hafs';
const QCF4 = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/ttf';
const COMPLEXE = 'https://fonts.qurancomplex.gov.sa/fonts';

/** polices du texte coranique, chargées au démarrage */
export const POLICES_TEXTE: Record<string, string> = {
  KFGQPCHafs: `${COMPLEXE}/hafs-3.0.woff`,             // Complexe du roi Fahd, Hafs 3.0
  UthmanicWarsh: `${COMPLEXE}/warsh-3.0.woff`,         // Complexe du roi Fahd, Warsh 3.0
  AmiriQuran: 'https://fonts.gstatic.com/s/amiriquran/v19/_Xmo-Hk0rD6DbUL4_vH8Zq5t.ttf',
};

/** police d'une page du mushaf : QCF V2 (noir) ou V4 (couleurs du tajwid dessinées dans la police) */
export function policePage(n: number, tajwid: boolean): { famille: string; url: string } {
  return tajwid
    ? { famille: `QCF4_${n}`, url: `${QCF4}/p${n}.ttf` }
    : { famille: `QCF${n}`, url: `${QCF}/v2/ttf/p${n}.ttf` };
}

const dossier = new Directory(Paths.document, 'polices');
const enCours: Record<string, Promise<void>> = {};

/** télécharge un fichier de police une seule fois (gardé sous ce nom dans les documents de l'app) */
async function telecharger(nom: string, url: string): Promise<File> {
  if (!dossier.exists) dossier.create({ intermediates: true });
  const woff = Platform.OS === 'android' && url.endsWith('.woff');   // Android ne lit pas le WOFF
  const ext = woff ? 'ttf' : url.split('.').pop() ?? 'ttf';
  const fichier = new File(dossier, `${nom}.${ext}`);
  if (!fichier.exists || fichier.size === 0) {
    const tmp = new File(dossier, `${nom}.part`);
    if (tmp.exists) tmp.delete();
    await File.downloadFileAsync(url, tmp);
    if (woff) { await woffEnTtf(tmp.uri, fichier.uri); tmp.delete(); } else tmp.moveSync(fichier);
  }
  return fichier;
}

/** télécharge la police une seule fois puis l'enregistre sous ce nom de famille */
export function chargerPolice(famille: string, url: string): Promise<void> {
  if (Font.isLoaded(famille)) return Promise.resolve();
  if (famille === 'UthmanicWarsh') return chargerWarsh();
  if (!enCours[famille]) {
    enCours[famille] = (async () => {
      await Font.loadAsync({ [famille]: (await telecharger(famille, url)).uri });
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
const V10: Record<string, string> = {
  '\u0870': '\u0627\u064E', '\u0872': '\u0627\u064F', '\u0873': '\u0627\u06DF', '\u0874': '\u0627\u0650', '\u0876': '\u0627\u06EC',
  '\u0878': '\u0627', '\u0879': '\u0627\u06EA', '\u0887': '\u06DF', '\u0888': '\u06DF', '\u08C9': '\u06E6',
  '\u08F0': '\u0657', '\u08F1': '\u065E', '\u08F2': '\u0656', '\u065C': '\u06EA', '\u06D1': '\u06E7',
  // signes de pause propres au mushaf Hafs (ۙ ۚ ۛ), absents de la police V21
  '\u06D9': '', '\u06DA': '', '\u06DB': '',
  // la V21 dessine elle-même le cercle autour des chiffres de fin de verset
  '\u06DD': '',
};
/** texte Warsh tel que la police chargée l'écrit (rien ne change avec la police 3.0 du Complexe) */
export const ecrireWarsh = (t: string) => (warshAncien
  ? t.replace(/\u065C\u0640/g, '\u06EA').replace(/[\u0870\u0872\u0873\u0874\u0876\u0878\u0879\u0887\u0888\u08C9\u08F0-\u08F2\u065C\u06D1\u06D9-\u06DB\u06DD]/g, (c) => V10[c] ?? c)
  : t);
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
export interface EtatMushaf { faites: number; enCours: boolean; echec: boolean }
const etats: Partial<Record<string, EtatMushaf>> = {};
const cleM = (tajwid: boolean) => String(tajwid);
function pagesGardees(tajwid: boolean): Set<string> {
  try { return new Set(dossier.exists ? dossier.list().filter((f): f is File => f instanceof File && f.size > 0).map((f) => f.name) : []); } catch { return new Set(); }
}
const etatMushaf = (tajwid: boolean): EtatMushaf => {
  const k = cleM(tajwid);
  if (!etats[k]) {
    const noms = pagesGardees(tajwid);
    let faites = 0;
    for (let n = 1; n <= NB_PAGES; n++) if (noms.has(`${policePage(n, tajwid).famille}.ttf`)) faites++;
    etats[k] = { faites, enCours: false, echec: false };
  }
  return etats[k]!;
};
export const useMushafHorsLigne = (tajwid: boolean) => useSyncExternalStore(abonner, () => etatMushaf(tajwid));
const changerMushaf = (tajwid: boolean, e: Partial<EtatMushaf>) => { etats[cleM(tajwid)] = { ...etatMushaf(tajwid), ...e }; prevenir(); };
export const arreterMushaf = (tajwid: boolean) => changerMushaf(tajwid, { enCours: false });
/** télécharge les polices des 604 pages, quatre à la fois ; reprend là où l'on s'était arrêté */
export async function telechargerMushaf(tajwid: boolean) {
  if (etatMushaf(tajwid).enCours) return;
  delete etats[cleM(tajwid)];                     // des pages ont pu arriver en lisant
  changerMushaf(tajwid, { enCours: true, echec: false });
  const noms = pagesGardees(tajwid);
  const reste = Array.from({ length: NB_PAGES }, (_, i) => policePage(i + 1, tajwid)).filter((p) => !noms.has(`${p.famille}.ttf`));
  let rates = 0;                                  // échecs d'affilée : le réseau est parti
  const un = async () => {
    for (let p = reste.shift(); p; p = reste.shift()) {
      if (!etatMushaf(tajwid).enCours) return;
      try { await telecharger(p.famille, p.url); rates = 0; changerMushaf(tajwid, { faites: etatMushaf(tajwid).faites + 1 }); }
      catch { if (++rates >= 4) { changerMushaf(tajwid, { enCours: false, echec: true }); return; } reste.push(p); }
    }
  };
  await Promise.all([un(), un(), un(), un()]);
  if (etatMushaf(tajwid).enCours) changerMushaf(tajwid, { enCours: false });
}

/** polices du texte : attend au plus `delai` ms (hors ligne au premier lancement, l'app s'ouvre quand même) */
export function chargerPolicesTexte(delai = 8000): Promise<void> {
  const tout = Promise.allSettled(Object.entries(POLICES_TEXTE).map(([f, u]) => chargerPolice(f, u))).then(() => { if (textePret()) prevenir(); else reprendrePolices(); });
  return Promise.race([tout, new Promise<void>((ok) => setTimeout(ok, delai))]);
}
