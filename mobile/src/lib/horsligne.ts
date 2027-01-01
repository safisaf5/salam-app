// Télécharger la voix d'un récitateur (une sourate, un juz ou tout le Coran) pour l'écouter sans Internet.
//   Quatre fichiers à la fois. Chaque MP3 arrive sous le nom « .part », il est contrôlé, puis prend son nom : ce qui est sur
//   le disque est toujours entier. Reprendre, c'est donc demander ce qui manque, même après la fermeture de l'app.
//   Les demandes en cours sont gardées dans horsligne.json. Les sons sont rangés par lib/sonsLocaux.ts, qui dit où.
import { Directory, File, Paths, type DownloadTask } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { autresRecitants, recitantsDe, type Recitant } from '../donnees/recitants';
import { NB_VERSETS_WARSH, versetsHafsDe } from '../donnees/warsh';
import { juzDe } from './reperes';
import type { Riwaya } from './preferences';
import { cleVoix, dossierSourate, dossierVoix, estMp3, fichierSon, INSTANTS, lireInstants, oublierInstants, parVerset, racineSons, sortirDeSauvegarde, type Instants } from './sonsLocaux';
import { ecrireJSON, lireJSON } from './stockage';

export const SOURATES: { n: number; nom: string; versets: number }[] = require('../donnees/sourates.json');
const LONGUEURS: number[][] = require('../donnees/longueurs.json');   // voir scripts/longueurs.mjs

/** n : numéro de la sourate ou du juz ; 0 pour tout le Coran */
export interface Portion { quoi: 'sourate' | 'juz' | 'tout'; n: number }
/** un MP3 à recevoir. v : 0 pour toute la sourate ; versets : combien il en contient ; poids : sa longueur à l'oreille */
export interface Son { s: number; v: number; versets: number; poids: number; essais?: number }
const idSon = (x: { s: number; v: number }) => `${x.s}:${x.v}`;

// ---------- ce qu'il faut recevoir ----------
/** en Warsh, trois voix d'EveryAyah gardent les numéros de Hafs */
const numerotation = (r: Recitant, riwaya: Riwaya): Riwaya => (riwaya === 'warsh' && !r.numHafs ? 'warsh' : 'hafs');
const nbVersets = (s: number, num: Riwaya) => (num === 'warsh' ? NB_VERSETS_WARSH[s - 1] : SOURATES[s - 1].versets);
const longueur = (s: number, v: number, num: Riwaya) => (num === 'warsh' ? versetsHafsDe(s, v) : [v]).reduce((a, h) => a + (LONGUEURS[s - 1][h - 1] ?? 0), 0);

/** les MP3 d'une portion ; sauf : sourates que l'utilisateur a supprimées depuis. Avec un MP3 par sourate, un juz prend en
 *  entier les sourates qu'il touche */
export function sonsDe(r: Recitant, riwaya: Riwaya, p: Portion, sauf: number[] = []): Son[] {
  const num = numerotation(r, riwaya), out: Son[] = [];
  const juz = (i: number): [number, number] => (i >= 30 ? [115, 1] : juzDe(num)[i]);
  const [s1, v1] = p.quoi === 'juz' ? juz(p.n - 1) : [p.quoi === 'sourate' ? p.n : 1, 1];
  const [s2, v2] = p.quoi === 'juz' ? juz(p.n) : [p.quoi === 'sourate' ? p.n + 1 : 115, 1];   // où ça s'arrête, exclu
  for (let s = s1; s < s2 || (s === s2 && v2 > 1); s++) {
    if (sauf.includes(s)) continue;
    const nb = nbVersets(s, num);
    const versets = (de: number, a: number) => Array.from({ length: a - de + 1 }, (_, i) => ({ s, v: de + i, versets: 1, poids: longueur(s, de + i, num) }));
    if (parVerset(r)) out.push(...versets(s === s1 ? v1 : 1, s === s2 ? v2 - 1 : nb));
    else out.push({ s, v: 0, versets: nb, poids: versets(1, nb).reduce((a, x) => a + x.poids, 0) });
  }
  return out;
}

// ---------- les sites ----------
/** le site a répondu, mais pas par un son : page d'erreur, page d'accueil d'un wifi public, fichier coupé */
class Refus extends Error {}
/** ce son n'existe pas chez ce récitateur : inutile d'insister */
class Absent extends Error {}

async function repondre<T>(url: string, init: { method?: string }, lire: (x: Response) => T | Promise<T>): Promise<T> {
  const arret = new AbortController(), delai = setTimeout(() => arret.abort(), 30000);   // sur Android, fetch attendrait sans fin
  try {
    const x = await fetch(url, { ...init, signal: arret.signal });
    if (!x.ok) throw new Error(`HTTP ${x.status}`);
    return await lire(x);
  } finally { clearTimeout(delai); }
}
const json = (url: string) => repondre(url, {}, async (x) => { const t = await x.text(); try { return JSON.parse(t); } catch { throw new Refus('réponse illisible'); } });
const trois = (x: number) => String(x).padStart(3, '0');
const complete = (u: string) => (u.startsWith('//') ? `https:${u}` : u.startsWith('http') ? u : `https://verses.quran.com/${u}`);

/** les instants d'une sourate, tels que versetAudio les lit sur le réseau ; quran.com donne tous les versets d'un coup */
async function chercherInstants(r: Recitant, s: number): Promise<Instants> {
  if (r.mp3) {
    const j = await json(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${s}&read=${r.mp3[0]}`), versets: Instants['versets'] = {};
    for (const x of Array.isArray(j) ? j : []) { const v = Number(x.ayah), a = Number(x.start_time), b = Number(x.end_time); if (v > 0 && b > a) versets[v] = [a, b]; }
    if (!Object.keys(versets).length) throw new Absent('sourate sans minutage');
    return { versets };
  }
  const mots: Instants['mots'] = {}, versets: Instants['versets'] = {}, sons: Instants['sons'] = {};
  if (r.qdc) {
    const a = (await json(`https://api.qurancdn.com/api/qdc/audio/reciters/${r.qdc}/audio_files?chapter=${s}&segments=true`)).audio_files?.[0];
    if (!a?.audio_url || !a.verse_timings?.length) throw new Absent('sourate introuvable');
    for (const x of a.verse_timings) {
      const v = Number(String(x.verse_key).split(':')[1]);
      versets[v] = [x.timestamp_from, x.timestamp_to];
      mots[v] = (x.segments ?? []).filter((e: number[]) => e.length === 3).map(([k, de, fin]: number[]) => [k - 1, k, de, fin]);   // mots comptés à partir de 1
    }
    sons[0] = a.audio_url.replace(/([^:])\/\//g, '$1/');
    return { mots, versets, sons };
  }
  const l = (await json(`https://api.quran.com/api/v4/recitations/${r.qc}/by_chapter/${s}?fields=segments&per_page=300`)).audio_files;
  for (const x of Array.isArray(l) ? l : []) {
    const v = Number(String(x.verse_key).split(':')[1]);
    if (!x.url) continue;
    sons[v] = complete(x.url); mots[v] = x.segments ?? [];
  }
  if (!Object.keys(sons).length) throw new Absent('sourate introuvable');
  return { mots, sons };
}
const attendus = new Map<string, Promise<Instants>>();
/** lus sur le téléphone s'ils y sont, sinon demandés une seule fois pour tous les versets de la sourate */
function instants(r: Recitant, s: number): Promise<Instants> {
  const k = `${cleVoix(r)}/${s}`, lu = lireInstants(cleVoix(r), s);
  if (lu) return Promise.resolve(lu);
  let p = attendus.get(k);
  if (!p) { p = chercherInstants(r, s); attendus.set(k, p); p.catch(() => attendus.delete(k)); }
  return p;
}
function adresse(r: Recitant, x: Son, i: Instants | null): string {
  if (r.ea) return `https://everyayah.com/data/${r.ea}/${trois(x.s)}${trois(x.v)}.mp3`;
  if (r.mp3) return `https://cdn.mp3quran.net/audio/${r.mp3[1]}${trois(x.s)}.mp3`;
  const u = i?.sons?.[x.v];
  if (!u) throw new Absent('son introuvable');
  return u;
}

// ---------- ce qui est sur le téléphone ----------
interface Inventaire { sons: Map<string, number>; parSourate: Map<number, { n: number; octets: number }>; octets: number }
const inventaires = new Map<string, Inventaire>(), lectures = new Map<string, Promise<Inventaire>>();
const vide = (): Inventaire => ({ sons: new Map(), parSourate: new Map(), octets: 0 });
function compter(inv: Inventaire, x: { s: number; v: number }, octets: number) {
  if (inv.sons.has(idSon(x))) return;
  inv.sons.set(idSon(x), octets);
  const p = inv.parSourate.get(x.s) ?? { n: 0, octets: 0 };
  inv.parSourate.set(x.s, { n: p.n + 1, octets: p.octets + octets });
  inv.octets += octets;
}
const souffler = () => new Promise<void>((ok) => setTimeout(ok, 0));
/** lu une fois sur le disque, sourate par sourate, sans bloquer l'écran ; les morceaux d'un lancement d'avant sont effacés */
function inventaire(cle: string): Promise<Inventaire> {
  let p = lectures.get(cle);
  if (!p) {
    p = (async () => {
      const inv = vide(), d = dossierVoix(cle);
      if (d.exists) for (const ds of d.list()) {
        if (!(ds instanceof Directory)) continue;
        for (const f of ds.list()) {
          if (!(f instanceof File)) continue;
          const v = /^(\d+)\.mp3$/.exec(f.name);
          if (v) compter(inv, { s: Number(ds.name), v: Number(v[1]) }, f.size ?? 0);
          else if (f.name.endsWith('.part')) f.delete();
          else inv.octets += f.size ?? 0;
        }
        await souffler();
      }
      inventaires.set(cle, inv);
      return inv;
    })();
    lectures.set(cle, p);
    p.catch(() => lectures.delete(cle));
  }
  return p;
}
export const placeLibre = (): number => { try { return Paths.availableDiskSpace ?? Infinity; } catch { return Infinity; } };
/** on ne remplit jamais le téléphone jusqu'au bord */
export const MARGE = 150e6;

// ---------- combien ça pèse ----------
const taillesVues = new Map<string, number>();
/** quelques sons de toutes les longueurs : deux courts, et six qui pèsent chacun un sixième de l'ensemble */
export function echantillon(sons: Son[]): Son[] {
  if (sons.length <= 8) return sons;
  const t = [...sons].sort((a, b) => a.poids - b.poids), total = t.reduce((a, x) => a + x.poids, 0);
  const pris = new Set([t[Math.floor(t.length * 0.1)], t[Math.floor(t.length * 0.5)]]);
  let cumul = 0, k = 0;
  for (const x of t) { cumul += x.poids; while (k < 6 && cumul >= ((k + 0.5) / 6) * total) { pris.add(x); k++; } }
  return [...pris];
}
/** taille = a + b × poids, au plus près des sons pesés (les grands comptent plus : ce sont eux qui font le total) */
export function droite(points: [number, number][]): [number, number] {
  const n = points.length, mx = points.reduce((a, p) => a + p[0], 0) / n, my = points.reduce((a, p) => a + p[1], 0) / n;
  const sxx = points.reduce((a, p) => a + (p[0] - mx) ** 2, 0), sxy = points.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0);
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  return b > 0 && a >= 0 ? [a, b] : [0, my / mx];
}
export interface Estimation { versets: number; manque: number; octets: number | null; modele?: [number, number] }
/** la taille de ce qui reste à recevoir, d'après l'en-tête de quelques fichiers ; octets null : aucun site n'a répondu */
export async function estimer(r: Recitant, riwaya: Riwaya, p: Portion): Promise<Estimation> {
  const cle = cleVoix(r), inv = await inventaire(cle), tous = sonsDe(r, riwaya, p), manque = tous.filter((x) => !inv.sons.has(idSon(x)));
  const e: Estimation = { versets: tous.reduce((a, x) => a + x.versets, 0), manque: manque.length, octets: 0 };
  if (!manque.length) return e;
  const points: [number, number][] = [];
  await Promise.all(echantillon(manque).map(async (x) => {
    const k = `${cle}/${idSon(x)}`;
    try {
      if (!taillesVues.has(k)) {
        const url = adresse(r, x, r.qc || r.qdc ? await instants(r, x.s) : null);
        await repondre(url, { method: 'HEAD' }, (h) => {
          const n = Number(h.headers.get('content-length'));
          if (!/^audio\//.test(h.headers.get('content-type') ?? '') || !(n > 0)) throw new Refus('pas un son');
          taillesVues.set(k, n);
        });
      }
      points.push([x.poids, taillesVues.get(k)!]);
    } catch { /* les autres suffiront */ }
  }));
  if (!points.length) return { ...e, octets: null };
  const [a, b] = droite(points);
  return { ...e, modele: [a, b], octets: manque.reduce((t, x) => t + (taillesVues.get(`${cle}/${idSon(x)}`) ?? a + b * x.poids), 0) };
}

// ---------- la file ----------
interface Demande extends Portion { r: string; riwaya: Riwaya; sauf?: number[]; modele?: [number, number] }
interface Lot { d: Demande; r: Recitant; cle: string; sons: Son[]; ids: Map<string, Son>; reste: Son[]; rates: Set<string>; faits: number; versets: number; versetsFaits: number; octets: number; estime: number; estimeFait: number }
interface Vol { lot: Lot; s: number; tache: DownloadTask | null; octets: number; attendu: number; annule: boolean }
/** coupe : plus de réseau, l'app réessaie toute seule ; place : le téléphone est plein */
export type Etat = 'repos' | 'marche' | 'pause' | 'coupe' | 'place';
const FICHE = 'horsligne.json', OUVRIERS = 4;
let etat: Etat = 'repos', lots: Lot[] = [], actifs = 0, echecs = 0, endormi = false, retour = 0;
let essai: ReturnType<typeof setTimeout> | null = null;
const enVol = new Map<string, Vol>(), suspendus = new Map<string, DownloadTask>();

const taille = (l: Lot, x: Son) => (l.d.modele ? l.d.modele[0] + l.d.modele[1] * x.poids : x.poids);
const enregistrer = () => ecrireJSON(FICHE, { version: 1, pause: etat === 'pause', demandes: lots.map((l) => l.d) });
function monter(d: Demande, r: Recitant): Lot {
  const cle = cleVoix(r), sons = sonsDe(r, d.riwaya, d, d.sauf);
  const l: Lot = { d, r, cle, sons, ids: new Map(sons.map((x) => [idSon(x), x])), reste: [], rates: new Set(), faits: 0, versetsFaits: 0, octets: 0, estimeFait: 0,
    versets: sons.reduce((a, x) => a + x.versets, 0), estime: 0 };
  const inv = inventaires.get(cle) ?? vide();
  for (const x of sons) { l.estime += taille(l, x); const n = inv.sons.get(idSon(x)); if (n == null) l.reste.push(x); else noter(l, x, n); }
  return l;
}
function noter(l: Lot, x: Son, octets: number) { l.faits++; l.versetsFaits += x.versets; l.octets += octets; l.estimeFait += taille(l, x); }

function prochain(): { lot: Lot; x: Son } | null {
  for (const lot of lots) while (lot.reste.length) {
    const x = lot.reste.shift()!, k = `${lot.cle}/${idSon(x)}`;
    if (!inventaires.get(lot.cle)?.sons.has(idSon(x)) && !enVol.has(k)) return { lot, x };   // sinon, une autre demande l'a pris
  }
  return null;
}
/** une demande finie quitte la file ; s'il lui manque des sons que le site n'a pas, elle reste et le dit */
function verifier() {
  for (const lot of [...lots]) {
    if (lot.reste.length || [...enVol.values()].some((v) => v.lot === lot)) continue;
    const inv = inventaires.get(lot.cle), manque = lot.sons.filter((x) => !inv?.sons.has(idSon(x)) && !lot.rates.has(idSon(x)));
    if (!manque.length) { if (!lot.rates.size) { lots = lots.filter((l) => l !== lot); enregistrer(); } }
    else lot.reste = manque.filter((x) => !enVol.has(`${lot.cle}/${idSon(x)}`));
  }
}
function lancer() {
  if (essai) { clearTimeout(essai); essai = null; }
  etat = 'marche'; echecs = 0;
  if (!endormi) while (actifs < OUVRIERS) {
    actifs++;
    ouvrier().finally(() => {
      if (--actifs || etat !== 'marche' || endormi) return;
      if (lots.some((l) => l.reste.length)) lancer(); else { etat = 'repos'; prevenir(true); }
    });
  }
  prevenir(true);
}
async function ouvrier() {
  while (etat === 'marche' && !endormi) { const p = prochain(); if (!p) return; await recevoir(p.lot, p.x); }
}
/** les fichiers en route s'arrêtent là où ils en sont ; ils reprendront au même octet si le site le permet */
const suspendre = () => { for (const v of enVol.values()) try { v.tache?.pause(); } catch { /* déjà fini */ } };
function arreter(e: Etat) { etat = e; suspendre(); enregistrer(); prevenir(true); }
function couper() {
  arreter('coupe');
  essai = setTimeout(() => { essai = null; if (etat === 'coupe') lancer(); }, Date.now() - retour < 10000 ? 1000 : 20000);
}

async function recevoir(lot: Lot, x: Son) {
  const { r, cle } = lot, k = `${cle}/${idSon(x)}`, vol: Vol = { lot, s: x.s, tache: null, octets: 0, attendu: 0, annule: false };
  enVol.set(k, vol);
  try {
    const i = r.ea ? null : await instants(r, x.s);
    if (vol.annule) return;
    const f = fichierSon(cle, x.s, x.v), d = dossierSourate(cle, x.s);
    if (!d.exists) { d.create({ intermediates: true }); sortirDeSauvegarde(racineSons()); }
    if (i) garderInstants(cle, x.s, i);           // avant le son : un son gardé a toujours ses instants
    if (!f.exists) {
      const url = adresse(r, x, i);
      if (placeLibre() < MARGE + (lot.d.modele ? taille(lot, x) : 0)) { lot.reste.unshift(x); arreter('place'); return; }
      const tmp = new File(d, `${x.v}.part`), arrive = await transferer(k, vol, url, tmp);
      if (vol.annule) return;
      if (!arrive) { lot.reste.unshift(x); return; }
      controler(tmp, vol.attendu);
      tmp.moveSync(f);
    }
    echecs = 0;
    const octets = fichierSon(cle, x.s, x.v).size ?? 0;
    compter(inventaires.get(cle)!, x, octets);
    for (const l of lots) { const y = l.cle === cle ? l.ids.get(idSon(x)) : undefined; if (y) noter(l, y, octets); }
  } catch (e) { if (!vol.annule) rater(lot, x, e); } finally {
    if (enVol.get(k) === vol) enVol.delete(k);
    verifier(); prevenir();
  }
}
/** vrai : le fichier est là ; faux : mis en pause en route */
async function transferer(k: string, vol: Vol, url: string, tmp: File): Promise<boolean> {
  if (etat !== 'marche' || endormi) return false;
  const suite = suspendus.get(k);
  suspendus.delete(k);
  const attendre = async (t: DownloadTask, p: Promise<File | null>) => { vol.tache = t; if (await p) return true; if (!vol.annule) suspendus.set(k, t); return false; };
  if (suite) { try { return await attendre(suite, suite.resumeAsync()); } catch { if (vol.annule) return false; /* le site ne reprend pas au milieu : depuis le début */ } }
  if (tmp.exists) tmp.delete();
  // au premier plan : en arrière-plan, iOS attendrait le réseau sans jamais dire qu'il manque
  const t = File.createDownloadTask(url, tmp, { sessionType: 'foreground', onProgress: ({ bytesWritten, totalBytes }) => {
    const v = enVol.get(k);
    if (v) { v.octets = bytesWritten; v.attendu = Math.max(v.attendu, totalBytes); prevenir(); }
  } });
  return attendre(t, t.downloadAsync());
}
/** un son entier, ou rien : une page web rendue avec un code de réussite ne doit jamais être gardée comme un MP3 */
function controler(f: File, attendu: number) {
  let bon = false;
  try {
    const n = f.size ?? 0;
    if (n > 0 && n >= attendu) { const h = f.open(); try { bon = estMp3(h.readBytesSync(Math.min(n, 4096))); } finally { h.close(); } }
  } catch { /* illisible */ }
  if (!bon) { if (f.exists) f.delete(); throw new Refus('pas un MP3'); }
}
function garderInstants(cle: string, s: number, i: Instants) {
  const d = dossierSourate(cle, s), f = new File(d, INSTANTS);
  if (f.exists) return;
  const tmp = new File(d, 'instants.part');
  if (tmp.exists) tmp.delete();
  tmp.create(); tmp.writeSync(JSON.stringify(i)); tmp.moveSync(f);
  inventaires.get(cle)!.octets += new File(d, INSTANTS).size ?? 0;
  attendus.delete(`${cle}/${s}`);
}
function rater(lot: Lot, x: Son, e: unknown) {
  const code = Number(/HTTP (\d{3})/.exec(String((e as Error)?.message ?? e))?.[1]);
  if (e instanceof Absent || code === 404 || code === 410) { lot.rates.add(idSon(x)); return; }
  if (etat !== 'marche' || endormi) { lot.reste.unshift(x); return; }
  if (placeLibre() < MARGE) { lot.reste.unshift(x); arreter('place'); return; }
  // le site répond, mais mal (erreur, page web) : trois essais pour ce fichier. Sans réponse, on réessaiera tant qu'il faut
  if ((code || e instanceof Refus) && (x.essais = (x.essais ?? 0) + 1) >= 3) { lot.rates.add(idSon(x)); return; }
  lot.reste.push(x);
  if (++echecs >= OUVRIERS) couper();             // quatre de suite : le réseau est parti
}

// ---------- ce que l'écran demande ----------
/** ajoute une demande et lance la file ; lève une erreur lisible si la place manque */
export async function telecharger(r: Recitant, riwaya: Riwaya, p: Portion, e?: Estimation) {
  await reprendreTelechargements();
  const cle = cleVoix(r);
  await inventaire(cle);
  const deja = lots.find((l) => l.cle === cle && l.d.quoi === p.quoi && l.d.n === p.n);
  if (deja && !deja.d.sauf) return reprendre();   // demandée deux fois
  const reste = lots.reduce((a, l) => a + Math.max(0, (octetsPrevus(l) ?? 0) - l.octets), 0) + (e?.octets ?? 0);
  if (reste + MARGE > placeLibre()) throw new Error(`Il faut environ ${enMo(reste + MARGE)} libres sur le téléphone, il en reste ${enMo(placeLibre())}.`);
  if (deja) { lots = lots.filter((l) => l !== deja); annuler((v) => v.lot === deja); }   // redemandée en entier, avec les sourates supprimées entre-temps
  lots.push(monter({ quoi: p.quoi, n: p.n, r: r.id, riwaya, ...(e?.modele && { modele: e.modele }) }, r));
  verifier();
  lancer();
  enregistrer();
}
export const mettreEnPause = () => { if (essai) { clearTimeout(essai); essai = null; } arreter('pause'); };
export function reprendre() { for (const l of lots) { l.rates.clear(); for (const x of l.sons) x.essais = 0; } verifier(); lancer(); enregistrer(); }

let relecture: Promise<void> | null = null;
/** au lancement de l'app : les demandes d'avant reprennent là où elles en étaient, sauf si elles étaient en pause */
export const reprendreTelechargements = (): Promise<void> => (relecture ??= (async () => {
  AppState.addEventListener('change', (a) => {
    // iOS gèle l'app dès qu'on la quitte : les fichiers en route sont suspendus plutôt que perdus
    if (a === 'background' && Platform.OS === 'ios') { endormi = true; suspendre(); }
    if (a === 'active') { retour = Date.now(); endormi = false; if (etat === 'marche' || etat === 'coupe') lancer(); }
  });
  const lu = lireJSON<{ pause: boolean; demandes: Demande[] }>(FICHE);
  for (const d of lu?.demandes ?? []) {
    const r = [...recitantsDe(d.riwaya), ...autresRecitants(d.riwaya)].find((x) => x.id === d.r);
    if (r) { await inventaire(cleVoix(r)); lots.push(monter(d, r)); }
  }
  verifier();
  if (!lots.length) return;
  if (lu?.pause) { etat = 'pause'; prevenir(true); } else lancer();
})());

function annuler(lesquels: (v: Vol, k: string) => boolean) {
  for (const [k, v] of enVol) if (lesquels(v, k)) { v.annule = true; enVol.delete(k); try { v.tache?.cancel(); } catch { /* déjà fini */ } }
}
const effacerDossier = (d: Directory) => { try { if (d.exists) d.delete(); } catch { /* il sera relu au prochain lancement */ } };
function apresSuppression() { verifier(); if (!lots.length && etat !== 'marche') { if (essai) clearTimeout(essai); essai = null; etat = 'repos'; } enregistrer(); prevenir(true); }
/** retire une demande de la file ; ce qui est déjà arrivé reste sur le téléphone */
export function retirer(id: string) {
  lots = lots.filter((l) => idLot(l) !== id);
  annuler((v) => !lots.includes(v.lot));
  apresSuppression();
}
export function supprimerVoix(cle: string) {
  lots = lots.filter((l) => l.cle !== cle);
  annuler((v) => v.lot.cle === cle);
  for (const k of suspendus.keys()) if (k.startsWith(`${cle}/`)) suspendus.delete(k);
  effacerDossier(dossierVoix(cle)); oublierInstants(cle);
  inventaires.delete(cle); lectures.delete(cle);
  apresSuppression();
}
/** une demande en cours qui contient cette sourate continue sans elle */
export function supprimerSourate(cle: string, s: number) {
  annuler((v) => v.lot.cle === cle && v.s === s);
  for (const k of suspendus.keys()) if (k.startsWith(`${cle}/${s}:`)) suspendus.delete(k);
  const inv = inventaires.get(cle), fiche = new File(dossierSourate(cle, s), INSTANTS);
  if (inv) {
    inv.octets -= (inv.parSourate.get(s)?.octets ?? 0) + (fiche.exists ? fiche.size ?? 0 : 0);
    inv.parSourate.delete(s);
    for (const k of inv.sons.keys()) if (k.startsWith(`${s}:`)) inv.sons.delete(k);
  }
  effacerDossier(dossierSourate(cle, s)); oublierInstants(`${cle}/${s}`);
  for (const l of lots) if (l.cle === cle && l.sons.some((x) => x.s === s)) {
    const n = monter({ ...l.d, sauf: [...(l.d.sauf ?? []), s] }, l.r);
    Object.assign(l, n, { reste: n.reste.filter((x) => !enVol.has(`${cle}/${idSon(x)}`)) });   // même objet : les fichiers en route le connaissent
  }
  lots = lots.filter((l) => l.sons.length);
  apresSuppression();
}
export function toutSupprimerVoix() {
  lots = []; annuler(() => true); suspendus.clear();
  effacerDossier(racineSons());
  for (const k of inventaires.keys()) oublierInstants(k);
  inventaires.clear(); lectures.clear();
  if (essai) clearTimeout(essai);
  essai = null; etat = 'repos';
  enregistrer(); prevenir(true);
}

// ---------- ce que l'écran montre ----------
export const enMo = (o: number) => (o >= 9.95e9 ? `${Math.round(o / 1e9)} Go` : o >= 999.5e6 ? `${(o / 1e9).toFixed(1).replace('.', ',')} Go` : o >= 9.95e6 || !o ? `${Math.round(o / 1e6)} Mo` : `${Math.max(0.1, o / 1e6).toFixed(1).replace('.', ',')} Mo`);
export const nomPortion = (p: Portion) => (p.quoi === 'tout' ? 'Tout le Coran' : p.quoi === 'juz' ? `Juz ${p.n}` : SOURATES[p.n - 1].nom);
const idLot = (l: Lot) => `${l.cle}|${l.d.quoi}|${l.d.n}`;
/** le total annoncé, corrigé par ce qui est vraiment arrivé ; null tant qu'on n'en sait rien */
function octetsPrevus(l: Lot): number | null {
  if (!l.d.modele && l.faits < 3) return null;
  const juste = l.faits >= 3 && l.estimeFait ? l.octets / l.estimeFait : 1;
  return l.octets + Math.max(0, l.estime - l.estimeFait) * juste;
}
export interface LotVu { id: string; nom: string; titre: string; versets: number; versetsFaits: number; octets: number; total: number | null; rates: number }
/** versets : ceux qu'on peut écouter ; sourates : combien sont entières */
export interface VoixGardee { cle: string; r: Recitant | null; riwaya: Riwaya; octets: number; versets: number; sourates: number }
export interface HorsLigne { etat: Etat; lots: LotVu[]; voix: VoixGardee[]; octets: number }

let annuaire: Map<string, { r: Recitant; riwaya: Riwaya }> | null = null;
function quiEst(cle: string) {
  if (!annuaire) { annuaire = new Map(); for (const w of ['hafs', 'warsh'] as const) for (const r of [...recitantsDe(w), ...autresRecitants(w)]) annuaire.set(cleVoix(r), { r, riwaya: w }); }
  return annuaire.get(cle);
}
/** ce qu'on a d'une voix, sourate par sourate */
export function souratesGardees(cle: string): { s: number; versets: number; sur: number; octets: number }[] {
  const q = quiEst(cle), num = q ? numerotation(q.r, q.riwaya) : 'hafs';
  return [...(inventaires.get(cle)?.parSourate ?? [])].sort((a, b) => a[0] - b[0]).map(([s, x]) => { const sur = nbVersets(s, num); return { s, sur, octets: x.octets, versets: q && !parVerset(q.r) ? sur : x.n }; });
}
function photo(): HorsLigne {
  const voix = [...inventaires].filter(([, i]) => i.octets > 0).map(([cle, i]): VoixGardee => {
    const l = souratesGardees(cle), q = quiEst(cle);
    return { cle, r: q?.r ?? null, riwaya: q?.riwaya ?? 'hafs', octets: i.octets, versets: l.reduce((a, x) => a + x.versets, 0), sourates: l.filter((x) => x.versets >= x.sur).length };
  });
  return { etat, voix, octets: voix.reduce((a, v) => a + v.octets, 0), lots: lots.map((l) => {
    const enRoute = [...enVol.values()].reduce((a, v) => a + (v.lot === l ? v.octets : 0), 0), octets = l.octets + enRoute, total = octetsPrevus(l);
    return { id: idLot(l), nom: l.r.nom, titre: nomPortion(l.d), versets: l.versets, versetsFaits: l.versetsFaits, octets, total: total && Math.max(total, octets), rates: l.rates.size };
  }) };
}
let vu: HorsLigne = { etat, lots: [], voix: [], octets: 0 }, attente: ReturnType<typeof setTimeout> | null = null;
const abonnes = new Set<() => void>();
/** quatre fois par seconde au plus : des centaines de petits fichiers arrivent par minute */
function prevenir(vite = false) {
  const dire = () => { if (attente) clearTimeout(attente); attente = null; vu = photo(); abonnes.forEach((f) => f()); };
  if (vite) dire(); else attente ??= setTimeout(dire, 250);
}
export const horsLigne = () => vu;
export const useHorsLigne = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, horsLigne);
/** à l'ouverture de l'écran : ce que le téléphone garde de chaque voix */
export async function lireVoix() {
  await reprendreTelechargements();
  const d = racineSons();
  if (d.exists) for (const x of d.list()) if (x instanceof Directory) await inventaire(x.name);
  prevenir(true);
}
