// Imams pour comparer, servis par quran.com : un MP3 par verset et l'instant de chaque mot (segments),
// ce qui permet de faire entendre le mot seul ou avec les mots autour. Vérifiés le 15.12.2026.
// Warsh : quran.com n'en a pas ; EveryAyah sert un MP3 par verset, sans minutage des mots (on joue le verset entier).
// Abdul-Basit y suit la numérotation Warsh, Ad-Dosary et Al-Jazaery celle de Hafs (vérifié le 18.12.2026 : 2:286, 74:56).
import { minutage, type Minutage } from './minutage';
import { versetHafs, versetsHafsDe } from './warsh';

export interface Recitant { id: string; nom: string; ar: string; qc?: number; ea?: string; numHafs?: boolean }

export const RECITANTS: Recitant[] = [
  { id: 'husary', nom: 'Al-Husary', ar: 'الحصري', qc: 6 },
  { id: 'husary-muallim', nom: 'Al-Husary (enseignement)', ar: 'الحصري المعلم', qc: 12 },
  { id: 'sudais', nom: 'As-Sudais', ar: 'السديس', qc: 3 },
  { id: 'shuraym', nom: 'Ash-Shuraym', ar: 'الشريم', qc: 10 },
  { id: 'alafasy', nom: 'Al-Afasy', ar: 'العفاسي', qc: 7 },
  { id: 'minshawy', nom: 'Al-Minshawy', ar: 'المنشاوي', qc: 9 },
  { id: 'abdulbasit', nom: 'Abdul-Basit', ar: 'عبد الباسط', qc: 2 },
  { id: 'shaatree', nom: 'Ash-Shatri', ar: 'الشاطري', qc: 4 },
];

export const RECITANTS_WARSH: Recitant[] = [
  { id: 'abdulbasit-warsh', nom: 'Abdul-Basit (Warsh)', ar: 'عبد الباسط', ea: 'warsh/warsh_Abdul_Basit_128kbps' },
  { id: 'dosary-warsh', nom: 'Ad-Dosary', ar: 'إبراهيم الدوسري', ea: 'warsh/warsh_ibrahim_aldosary_128kbps', numHafs: true },
  { id: 'jazaery-warsh', nom: 'Al-Jazaery', ar: 'ياسين الجزائري', ea: 'warsh/warsh_yassin_al_jazaery_64kbps', numHafs: true },
];

export const recitantsDe = (riwaya: string) => (riwaya === 'warsh' ? RECITANTS_WARSH : RECITANTS);
export const recitantDe = (id: string, riwaya = 'hafs') => recitantsDe(riwaya).find((r) => r.id === id) ?? recitantsDe(riwaya)[0];


export interface VersetAudio { url: string; mots: Minutage }   // mots : vide si le minutage ne colle pas au verset

const cache = new Map<string, Promise<{ url: string; entrees: unknown }>>();

/** le MP3 d'un verset et l'instant de chacun de ses nb mots (nb = 0 : le MP3 seul) ; mot : celui qu'on cherche (0 = premier) */
export async function versetAudio(r: Recitant, sourate: number, verset: number, nb: number, mot = 0): Promise<VersetAudio> {
  if (r.ea) {
    const v = r.numHafs ? versetHafs(sourate, verset, mot) : verset;
    const n = (x: number) => String(x).padStart(3, '0');
    return { url: `https://everyayah.com/data/${r.ea}/${n(sourate)}${n(v)}.mp3`, mots: [] };
  }
  const cle = `${r.qc}:${sourate}:${verset}`;
  let p = cache.get(cle);
  if (!p) {
    p = fetch(`https://api.quran.com/api/v4/recitations/${r.qc}/by_ayah/${sourate}:${verset}?fields=segments`)
      .then((x) => x.json())
      .then((j) => {
        const a = j.audio_files?.[0];
        if (!a?.url) throw new Error('audio introuvable');
        const url = a.url.startsWith('//') ? `https:${a.url}` : a.url.startsWith('http') ? a.url : `https://verses.quran.com/${a.url}`;
        return { url, entrees: a.segments };
      });
    p.catch(() => cache.delete(cle));
    cache.set(cle, p);
  }
  const { url, entrees } = await p;
  return { url, mots: minutage(entrees, nb) };
}

/** les MP3 à jouer pour entendre tout le verset s:v (numérotation de la lecture choisie) ; un verset Warsh peut couvrir
 *  deux versets Hafs chez les récitants numérotés comme Hafs */
export async function pistesVerset(r: Recitant, s: number, v: number): Promise<string[]> {
  if (r.ea && r.numHafs) return Promise.all(versetsHafsDe(s, v).map((h) => versetAudio({ ...r, numHafs: false }, s, h, 0).then((x) => x.url)));
  return [(await versetAudio(r, s, v, 0)).url];
}
