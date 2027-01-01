// Les voix gardées sur le téléphone : où est chaque fichier, et à quel instant commence chaque mot ou chaque verset.
// versetAudio (donnees/recitants.ts) regarde ici avant d'aller sur Internet ; lib/horsligne.ts remplit ces dossiers.
//   Documents/sons/<voix>/<sourate>/<verset>.mp3    un MP3 par verset (quran.com, EveryAyah)
//   Documents/sons/<voix>/<sourate>/0.mp3           un MP3 pour toute la sourate (mp3quran, QuranicAudio)
//   Documents/sons/<voix>/<sourate>/instants.json   les instants, et l'adresse de chaque son
import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import { minutage } from '../donnees/minutage';
import type { Recitant, VersetAudio } from '../donnees/recitants';

/** en millisecondes, comme les sites les donnent. mots : entrées [de, à, début, fin] de chaque verset (voir minutage.ts) ;
 *  versets : [début, fin] de chaque verset dans le MP3 de la sourate ; sons : adresses, 0 pour toute la sourate */
export interface Instants { mots?: Record<number, number[][]>; versets?: Record<number, [number, number]>; sons?: Record<number, string> }

/** un MP3 par verset ; sinon, un par sourate */
export const parVerset = (r: Recitant) => !!r.ea || !(r.mp3 || r.qdc);
/** nom du dossier d'une voix. Il vient de la source, pas du récitateur : si sa source change un jour, ses vieux fichiers ne
 *  sont pas pris pour les nouveaux */
export const cleVoix = (r: Recitant) => (r.ea ? `ea-${r.ea.replace(/[^\w.-]/g, '_')}` : r.mp3 ? `mp3-${r.mp3[0]}` : r.qdc ? `qdc-${r.qdc}` : `qc-${r.qc}`);

export const racineSons = () => new Directory(Paths.document, 'sons');
export const dossierVoix = (cle: string) => new Directory(racineSons(), cle);
export const dossierSourate = (cle: string, s: number) => new Directory(racineSons(), cle, String(s));
export const fichierSon = (cle: string, s: number, v: number) => new File(dossierSourate(cle, s), `${v}.mp3`);
export const INSTANTS = 'instants.json';

const lus = new Map<string, Instants>();
export function lireInstants(cle: string, s: number): Instants | null {
  const k = `${cle}/${s}`, deja = lus.get(k);
  if (deja) return deja;
  try {
    const f = new File(dossierSourate(cle, s), INSTANTS);
    if (!f.exists) return null;
    const x = JSON.parse(f.textSync()) as Instants;
    lus.set(k, x);
    return x;
  } catch { return null; }
}
export const oublierInstants = (debut: string) => { for (const k of lus.keys()) if (k === debut || k.startsWith(`${debut}/`)) lus.delete(k); };

/** le verset s'il est sur le téléphone, sinon null (on ira sur Internet) */
export function versetLocal(r: Recitant, s: number, v: number, nb: number): VersetAudio | null {
  try {
    const cle = cleVoix(r), f = fichierSon(cle, s, parVerset(r) ? v : 0);
    if (!f.exists) return null;
    if (r.ea) return { url: f.uri, debut: 0, fin: null, mots: [] };
    const x = lireInstants(cle, s), mots = minutage(x?.mots?.[v], nb);
    if (parVerset(r)) return { url: f.uri, debut: 0, fin: null, mots };
    const t = x?.versets?.[v];
    return t ? { url: f.uri, debut: t[0] / 1000, fin: t[1] / 1000, mots } : null;
  } catch { return null; }
}

/** ces octets sont-ils le début d'un MP3 ? Une étiquette ID3, ou l'en-tête d'une trame MPEG de couche III ; quelques fichiers
 *  de mp3quran commencent par des centaines de zéros (vu le 01.01.2027). Une page web commence par « < ». */
export function estMp3(b: Uint8Array): boolean {
  let i = 0;
  while (i < b.length && b[i] === 0) i++;
  if (i + 3 >= b.length) return false;
  if (b[i] === 0x49 && b[i + 1] === 0x44 && b[i + 2] === 0x33) return true;
  return b[i] === 0xff && (b[i + 1] & 0xe0) === 0xe0 && (b[i + 1] & 0x18) !== 0x08 && (b[i + 1] & 0x06) === 0x02
    && (b[i + 2] & 0xf0) !== 0xf0 && (b[i + 2] & 0x0c) !== 0x0c;
}

/** ces sons se retéléchargent : ils n'ont rien à faire dans la sauvegarde iCloud. expo-file-system ne sait pas en sortir un
 *  dossier ; horsSauvegarde est une fonction du module natif SalamStudio. Dans une app compilée sans elle, rien ne se passe. */
export function sortirDeSauvegarde(d: Directory) {
  try { requireOptionalNativeModule<{ horsSauvegarde?(uri: string): void }>('SalamStudio')?.horsSauvegarde?.(d.uri); } catch { /* les sons restent dans la sauvegarde */ }
}
