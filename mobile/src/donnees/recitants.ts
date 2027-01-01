// Imams pour comparer. Trois services les publient :
//   quran.com   un MP3 par verset (qc), ou un MP3 par sourate (qdc), avec l'instant de chaque mot : on entend le mot seul ;
//   EveryAyah   un MP3 par verset (ea), sans l'instant des mots : on entend le verset entier ;
//   mp3quran    un MP3 par sourate (mp3) avec l'instant de chaque verset : on entend le verset entier.
// Vérifiés le 01.01.2027. Warsh : Abdul-Basit d'EveryAyah suit la numérotation Warsh, Ad-Dosary et Al-Jazaery celle de Hafs ;
// tous ceux de mp3quran en Warsh suivent la numérotation Warsh (18 : 105 versets, 79 : 45).
import { minutage, type Minutage } from './minutage';
import { versetHafs, versetsHafsDe } from './warsh';
import { versetLocal } from '../lib/sonsLocaux';

export interface Recitant { id: string; nom: string; ar: string; qc?: number; qdc?: number; ea?: string; mp3?: [number, string]; numHafs?: boolean }

export const RECITANTS: Recitant[] = [
  { id: 'husary', nom: 'Al-Husary', ar: 'الحصري', qc: 6 },
  { id: 'husary-muallim', nom: 'Al-Husary (enseignement)', ar: 'الحصري المعلم', qc: 12 },
  { id: 'dosari', nom: 'Yasser Ad-Dosari', ar: 'ياسر الدوسري', qdc: 97 },
  { id: 'juhany', nom: 'Al-Juhany', ar: 'عبد الله الجهني', ea: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps' },
  { id: 'abdulbasit', nom: 'Abdul-Basit Abdus-Samad', ar: 'عبد الباسط', qc: 2 },
  { id: 'abdulbasit-mujawwad', nom: 'Abdul-Basit (mujawwad)', ar: 'عبد الباسط المجود', qc: 1 },
  { id: 'sudais', nom: 'As-Sudais', ar: 'السديس', qc: 3 },
  { id: 'shuraym', nom: 'Ash-Shuraym', ar: 'الشريم', qc: 10 },
  { id: 'luhaidan', nom: 'Al-Luhaidan', ar: 'محمد اللحيدان', mp3: [107, 'muhammad-luhaidan/r1/'] },
  { id: 'muaiqly', nom: 'Al-Muaiqly', ar: 'ماهر المعيقلي', ea: 'MaherAlMuaiqly128kbps' },
  { id: 'alafasy', nom: 'Al-Afasy', ar: 'العفاسي', qc: 7 },
  { id: 'minshawy', nom: 'Al-Minshawy', ar: 'المنشاوي', qc: 9 },
  { id: 'minshawy-mujawwad', nom: 'Al-Minshawy (mujawwad)', ar: 'المنشاوي المجود', qc: 8 },
  { id: 'shaatree', nom: 'Ash-Shatri', ar: 'الشاطري', qc: 4 },
  { id: 'rifai', nom: 'Hani Ar-Rifai', ar: 'هاني الرفاعي', qc: 5 },
  { id: 'ghamdi', nom: 'Al-Ghamdi', ar: 'سعد الغامدي', ea: 'Ghamadi_40kbps' },
  { id: 'ajmy', nom: 'Al-Ajmy', ar: 'أحمد العجمي', ea: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net' },
  { id: 'hudhaify', nom: 'Al-Hudhaify', ar: 'الحذيفي', ea: 'Hudhaify_128kbps' },
  { id: 'ayyub', nom: 'Muhammad Ayyub', ar: 'محمد أيوب', ea: 'Muhammad_Ayyoub_128kbps' },
  { id: 'qatami', nom: 'Al-Qatami', ar: 'ناصر القطامي', ea: 'Nasser_Alqatami_128kbps' },
  { id: 'budair', nom: 'Al-Budair', ar: 'صلاح البدير', ea: 'Salah_Al_Budair_128kbps' },
  { id: 'qasim', nom: 'Al-Qasim', ar: 'عبد المحسن القاسم', ea: 'Muhsin_Al_Qasim_192kbps' },
  { id: 'jaber', nom: 'Ali Jaber', ar: 'علي جابر', ea: 'Ali_Jaber_64kbps' },
  { id: 'baleela', nom: 'Bandar Baleela', ar: 'بندر بليلة', mp3: [217, 'bandar-baleela/r1/'] },
  { id: 'turki', nom: 'Badr At-Turki', ar: 'بدر التركي', mp3: [254, 'badr-turki/r1/'] },
  { id: 'jalil', nom: 'Khalid Al-Jalil', ar: 'خالد الجليل', mp3: [20, 'khalid-jalil/r1/'] },
  { id: 'abkar', nom: 'Idris Abkar', ar: 'إدريس أبكر', mp3: [12, 'idrees-abkar/r1/'] },
  { id: 'thubaity', nom: 'Ath-Thubaity', ar: 'عبد البارئ الثبيتي', mp3: [49, 'abdulbari-thubaiti/r1/'] },
  { id: 'abbad', nom: 'Fares Abbad', ar: 'فارس عباد', ea: 'Fares_Abbad_64kbps' },
  { id: 'tablawi', nom: 'At-Tablawi', ar: 'الطبلاوي', ea: 'Mohammad_al_Tablaway_128kbps' },
];

export const RECITANTS_WARSH: Recitant[] = [
  { id: 'abdulbasit-warsh', nom: 'Abdul-Basit (Warsh)', ar: 'عبد الباسط', ea: 'warsh/warsh_Abdul_Basit_128kbps' },
  { id: 'husary-warsh', nom: 'Al-Husary (Warsh)', ar: 'الحصري', mp3: [120, 'mahmoud-husary/r3/'] },
  { id: 'kazabri-warsh', nom: 'Omar Al-Kazabri', ar: 'عمر القزابري', mp3: [80, 'omar-kazabri/r1/'] },
  { id: 'kouchi-warsh', nom: 'Laayoun El Kouchi', ar: 'العيون الكوشي', mp3: [16, 'laayoun-kouchi/r1/'] },
  { id: 'belalia-warsh', nom: 'Rachid Belalia', ar: 'رشيد بلعالية', mp3: [27, 'rachid-belalia/r1/'] },
  { id: 'deban-warsh', nom: 'Ahmad Deban', ar: 'أحمد ديبان', mp3: [301, 'ahmad-deeban/r7/'] },
  { id: 'dosary-warsh', nom: 'Ibrahim Ad-Dosary', ar: 'إبراهيم الدوسري', ea: 'warsh/warsh_ibrahim_aldosary_128kbps', numHafs: true },
  { id: 'jazaery-warsh', nom: 'Yassin Al-Jazaery', ar: 'ياسين الجزائري', ea: 'warsh/warsh_yassin_al_jazaery_64kbps', numHafs: true },
];

// tous les autres récitants de mp3quran qui ont le Coran entier, découpé par versets (147 en Hafs, 6 en Warsh)
const AUTRES: { i: number; n: string; a: string; d: string; w?: 1 }[] = require('./recitants_mp3.json');
const autre = (x: (typeof AUTRES)[number]): Recitant => ({ id: `mp3-${x.i}${x.w ? '-warsh' : ''}`, nom: x.n, ar: x.a, mp3: [x.i, x.d] });

export const recitantsDe = (riwaya: string) => (riwaya === 'warsh' ? RECITANTS_WARSH : RECITANTS);
export const autresRecitants = (riwaya: string): Recitant[] => AUTRES.filter((x) => !!x.w === (riwaya === 'warsh')).map(autre);
export const recitantDe = (id: string, riwaya = 'hafs') => recitantsDe(riwaya).find((r) => r.id === id)
  ?? (id.startsWith('mp3-') ? autresRecitants(riwaya).find((r) => r.id === id) : undefined) ?? recitantsDe(riwaya)[0];
/** ce récitant permet d'entendre un mot seul (sinon, le verset entier) */
export const motParMot = (r: Recitant) => !!(r.qc || r.qdc);

/** un son à jouer : tout le fichier (debut 0, fin null), ou une partie (le verset, dans le MP3 de sa sourate) */
export interface Piste { url: string; debut: number; fin: number | null }
/** mots : l'instant de chaque mot dans le fichier ; vide si le récitant n'en a pas, ou s'il ne colle pas au verset */
export interface VersetAudio extends Piste { mots: Minutage }

const cache = new Map<string, Promise<any>>();
/** une réponse demandée une seule fois ; un échec n'est pas gardé */
function demander<T>(cle: string, url: string, lire: (j: any) => T): Promise<T> {
  let p = cache.get(cle);
  if (!p) {
    p = fetch(url).then((x) => { if (!x.ok) throw new Error(`réponse ${x.status}`); return x.json(); }).then(lire);
    p.catch(() => cache.delete(cle));
    cache.set(cle, p);
  }
  return p;
}
const trois = (x: number) => String(x).padStart(3, '0');

/** le son d'un verset et l'instant de chacun de ses nb mots (nb = 0 : le son seul) ; mot : celui qu'on cherche (0 = premier) */
export async function versetAudio(r: Recitant, sourate: number, verset: number, nb: number, mot = 0): Promise<VersetAudio> {
  const v = r.ea && r.numHafs ? versetHafs(sourate, verset, mot) : verset;
  const local = versetLocal(r, sourate, v, nb);   // téléchargé dans « Hors ligne » : rien à demander
  if (local) return local;
  if (r.ea) {
    return { url: `https://everyayah.com/data/${r.ea}/${trois(sourate)}${trois(v)}.mp3`, debut: 0, fin: null, mots: [] };
  }
  if (r.mp3) {
    const [lecture, dossier] = r.mp3;
    const t = await demander(`mp3:${lecture}:${sourate}`, `https://www.mp3quran.net/api/v3/ayat_timing?surah=${sourate}&read=${lecture}`,
      (j) => new Map<number, [number, number]>((Array.isArray(j) ? j : []).map((x: any) => [Number(x.ayah), [Number(x.start_time), Number(x.end_time)]])));
    const x = t.get(verset);
    if (!x || !(x[1] > x[0])) throw new Error('verset sans minutage');
    return { url: `https://cdn.mp3quran.net/audio/${dossier}${trois(sourate)}.mp3`, debut: x[0] / 1000, fin: x[1] / 1000, mots: [] };
  }
  if (r.qdc) {
    const s = await demander(`qdc:${r.qdc}:${sourate}`, `https://api.qurancdn.com/api/qdc/audio/reciters/${r.qdc}/audio_files?chapter=${sourate}&segments=true`, (j) => j.audio_files?.[0]);
    const x = s?.verse_timings?.find((y: any) => y.verse_key === `${sourate}:${verset}`);
    if (!x || !s.audio_url) throw new Error('verset sans minutage');
    // ici les mots sont numérotés à partir de 1 et les instants comptés depuis le début de la sourate
    const mots = minutage((x.segments ?? []).filter((e: any) => e.length === 3).map(([k, a, b]: number[]) => [k - 1, k, a, b]), nb);
    return { url: s.audio_url.replace(/([^:])\/\//g, '$1/'), debut: x.timestamp_from / 1000, fin: x.timestamp_to / 1000, mots };
  }
  const { url, entrees } = await demander(`${r.qc}:${sourate}:${verset}`, `https://api.quran.com/api/v4/recitations/${r.qc}/by_ayah/${sourate}:${verset}?fields=segments`, (j) => {
    const a = j.audio_files?.[0];
    if (!a?.url) throw new Error('audio introuvable');
    return { url: a.url.startsWith('//') ? `https:${a.url}` : a.url.startsWith('http') ? a.url : `https://verses.quran.com/${a.url}`, entrees: a.segments as unknown };
  });
  return { url, debut: 0, fin: null, mots: minutage(entrees, nb) };
}

/** les sons à jouer pour entendre tout le verset s:v (numérotation de la lecture choisie) ; un verset Warsh peut couvrir
 *  deux versets Hafs chez les récitants numérotés comme Hafs */
export async function pistesVerset(r: Recitant, s: number, v: number): Promise<Piste[]> {
  if (r.ea && r.numHafs) return Promise.all(versetsHafsDe(s, v).map((h) => versetAudio({ ...r, numHafs: false }, s, h, 0)));
  return [await versetAudio(r, s, v, 0)];
}
