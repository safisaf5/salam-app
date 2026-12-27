// Historique des séances : chaque récitation ou prière est gardée sur le téléphone avec tout son audio (souffle par
// souffle) et ce que l'app en a compris (mots justes, fautes, conseils, paroles de la prière). On peut la réécouter en
// entier ou faute par faute. Documents/historique/<séance>/ : seance.json + un WAV par souffle. Rien ne part du téléphone.
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { ecrireWav } from './wav.ts';
import { noterSeance } from './assiduite.ts';
import { aRattraper, seancesAPurger } from './entretien.ts';
import type { MotCorrige } from '../moteur/direct.ts';

export interface MotH {
  place: number; verset: number | null; texte: string; ok: boolean; conseil: boolean;
  remarques: string[]; conseils: string[]; regles: string[]; debut: number | null; fin: number | null;
}
export interface SouffleH {
  wav: string;              // nom du fichier dans le dossier de la séance
  t: number;                // secondes depuis le début de la séance
  duree: number;
  s: number | null;         // sourate reconnue
  id: string | null;        // identifiant du souffle côté correction (relie aux avis donnés : `${id}#${place}`)
  mots: MotH[] | null;      // null : rien reconnu (toux, silence, passage introuvable)
  formule: string | null;   // takbir, tasmi‘, salam…
}
export interface SeanceH {
  id: string; debut: number; fin: number; mode: 'recitation' | 'priere'; riwaya: string; niveau: string;
  sourate: number; rakaat: number; souffles: SouffleH[];
  notee?: boolean;          // comptée dans l'assiduité (false : pas encore ; absent : séance d'avant ce champ, déjà comptée)
}
export interface ResumeH { id: string; debut: number; fin: number; mode: string; sourates: number[]; duree: number; mots: number; fautes: number; conseils: number; notee?: boolean; repris?: number }   // repris : date de reprise depuis une sauvegarde

const racine = () => { const d = new Directory(Paths.document, 'historique'); if (!d.exists) d.create(); return d; };
const dossierDe = (id: string) => { const d = new Directory(racine(), id); if (!d.exists) d.create(); return d; };

let courante: SeanceH | null = null;
let cacheListe: ResumeH[] | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => { cacheListe = null; abonnes.forEach((f) => f()); };

function resumer(x: SeanceH): ResumeH {
  const mots = x.souffles.flatMap((s) => s.mots ?? []);
  const sourates = [...new Set(x.souffles.map((s) => s.s).filter((s): s is number => s != null))];
  return {
    id: x.id, debut: x.debut, fin: x.fin, mode: x.mode, sourates: sourates.length ? sourates : [x.sourate],
    duree: x.souffles.reduce((a, s) => a + s.duree, 0), mots: mots.length,
    fautes: mots.filter((m) => !m.ok).length, conseils: mots.filter((m) => m.ok && m.conseil).length, notee: x.notee,
  };
}

// une écriture par souffle au plus : noterSouffle puis comprendre réécrivent la même séance, on les regroupe
let enAttente: ReturnType<typeof setTimeout> | null = null;
let aEcrire: SeanceH | null = null;
function planifier(x: SeanceH) {
  if (aEcrire && aEcrire !== x) ecrire(aEcrire);
  aEcrire = x;
  if (!enAttente) enAttente = setTimeout(vider, 1500);
}
function vider() {
  if (enAttente) clearTimeout(enAttente);
  enAttente = null;
  const x = aEcrire; aEcrire = null;
  if (x) ecrire(x);
}

function ecrire(x: SeanceH) {
  try {
    const f = new File(dossierDe(x.id), 'seance.json');
    if (!f.exists) f.create();
    f.writeSync(JSON.stringify(x));
    const r = new File(dossierDe(x.id), 'resume.json');
    if (!r.exists) r.create();
    r.writeSync(JSON.stringify(resumer(x)));
  } catch (e) { if (__DEV__) console.log('[salam] historique', e); }
}

export function commencerSeance(o: { mode: 'recitation' | 'priere'; riwaya: string; niveau: string; sourate: number }) {
  finirSeance();
  const debut = Date.now();
  courante = { id: `h${debut.toString(36)}`, debut, fin: debut, rakaat: 0, souffles: [], notee: false, ...o };
}

/** la lecture reconnue en cours de séance (Hafs ou Warsh) remplace celle du départ */
export function changerLectureSeance(riwaya: string) {
  if (courante) courante.riwaya = riwaya;
}

/** garde l'audio d'un souffle ; renvoie l'objet à compléter quand le souffle est compris */
export function noterSouffle(audio: Float32Array, sr: number): SouffleH | null {
  const x = courante;
  if (!x) return null;
  const n = x.souffles.length;
  const wav = `${String(n).padStart(4, '0')}.wav`;
  try { ecrireWav(audio, wav, sr, dossierDe(x.id)); } catch { return null; }
  const s: SouffleH = { wav, t: (Date.now() - x.debut) / 1000 - audio.length / sr, duree: audio.length / sr, s: null, id: null, mots: null, formule: null };
  x.souffles.push(s);
  x.fin = Date.now();
  planifier(x);
  return s;
}

export function comprendre(s: SouffleH | null | undefined, o: { sourate?: number; id?: string; mots?: MotCorrige[]; formule?: string; rakaat?: number }) {
  if (!s || !courante) return;
  if (o.sourate != null) s.s = o.sourate;
  if (o.id) s.id = o.id;
  if (o.formule) s.formule = o.formule;
  if (o.mots) s.mots = o.mots.map((m) => ({
    place: m.place, verset: m.verset ?? null, texte: m.texte, ok: m.ok, conseil: m.conseils.length > 0,
    remarques: m.remarques, conseils: m.conseils, regles: m.regles, debut: m.debut ?? null, fin: m.fin ?? null,
  }));
  if (o.rakaat != null) courante.rakaat = o.rakaat;
  planifier(courante);
}

/** id de la séance en cours (pour ne fermer que celle-là, même si une autre a commencé entre-temps) */
export const seanceCourante = () => courante?.id ?? null;

export function finirSeance(rakaat?: number, id?: string | null) {
  if (id !== undefined && courante?.id !== id) return;   // une autre séance a commencé : on ne la ferme pas
  const x = courante;
  courante = null;
  if (!x) return;
  if (aEcrire === x) { aEcrire = null; if (enAttente) clearTimeout(enAttente); enAttente = null; }
  if (!x.souffles.length) { try { new Directory(racine(), x.id).delete(); } catch { /* rien */ } return; }
  x.fin = Date.now();
  if (rakaat != null) x.rakaat = rakaat;
  const r = resumer(x);
  noterSeance(x.debut, r.duree, r.mots);      // assiduité : gardée même si on efface l'historique
  x.notee = true;
  ecrire(x);
  prevenir();
}

export function listeSeances(): ResumeH[] {
  if (cacheListe) return cacheListe;
  const out: ResumeH[] = [];
  try {
    for (const d of racine().list()) {
      if (!(d instanceof Directory)) continue;
      try {
        const r = new File(d, 'resume.json');
        if (r.exists) out.push(JSON.parse(r.textSync()));
      } catch { /* séance abîmée */ }
    }
  } catch { /* pas encore de dossier */ }
  return (cacheListe = out.sort((a, b) => b.debut - a.debut));
}

export function lireSeance(id: string): SeanceH | null {
  try { return JSON.parse(new File(new Directory(racine(), id), 'seance.json').textSync()); } catch { return null; }
}

export const audioDe = (id: string, s: SouffleH) => new File(new Directory(racine(), id), s.wav).uri;

export function supprimerSeance(id: string) {
  try { new Directory(racine(), id).delete(); } catch { /* déjà partie */ }
  prevenir();
}

/** place prise par tout l'historique, en octets */
export function tailleHistorique(): number {
  let t = 0;
  try {
    for (const d of racine().list()) if (d instanceof Directory) for (const f of d.list()) if (f instanceof File) t += f.size ?? 0;
  } catch { /* rien */ }
  return t;
}

/** au lancement : les séances interrompues (app tuée) comptent dans l'assiduité, les vieilles séances partent
 *  (30 jours, ou 1 Go en tout), et les WAV « toute la séance » d'une écoute passée sont effacés */
export function entretenirHistorique(maintenant = Date.now()) {
  try {
    const seances: { id: string; debut: number; octets: number; repris?: number }[] = [];
    for (const d of racine().list()) {
      if (!(d instanceof Directory)) continue;
      let octets = 0, debut = maintenant, repris: number | undefined;
      for (const f of d.list()) {
        if (!(f instanceof File)) continue;
        if (f.name === 'complet.wav' && d.name !== courante?.id) { try { f.delete(); } catch { /* rien */ } continue; }
        octets += f.size ?? 0;
      }
      try {
        const r: ResumeH = JSON.parse(new File(d, 'resume.json').textSync());
        debut = r.debut; repris = r.repris;
        if (aRattraper([r], courante?.id ?? null).length) {
          noterSeance(r.debut, r.duree, r.mots);
          const x = lireSeance(r.id);
          if (x) { x.notee = true; ecrire(x); } else new File(d, 'resume.json').writeSync(JSON.stringify({ ...r, notee: true }));
        }
      } catch { /* pas de résumé : séance vide ou abîmée, datée de maintenant */ }
      seances.push({ id: d.name, debut, octets, repris });
    }
    for (const id of seancesAPurger(seances.filter((x) => x.id !== courante?.id), maintenant)) {
      try { new Directory(racine(), id).delete(); } catch { /* déjà partie */ }
    }
  } catch (e) { if (__DEV__) console.log('[salam] entretien historique', e); }
  prevenir();
}

/** un seul WAV avec toute la séance (souffles à la suite, 0,4 s de silence entre deux), pour l'écouter d'un trait */
export function audioComplet(id: string): string | null {
  const x = lireSeance(id);
  if (!x) return null;
  const f = new File(new Directory(racine(), id), 'complet.wav');
  if (f.exists) return f.uri;
  const parts: Uint8Array[] = [];
  let total = 0;
  for (const s of x.souffles) {
    try {
      const b = new File(new Directory(racine(), id), s.wav).bytesSync();
      parts.push(b.subarray(44)); total += b.length - 44;
    } catch { /* souffle perdu */ }
  }
  const pcm = new Float32Array(total / 2 + parts.length * 6400);
  let o = 0;
  for (const p of parts) {
    const v = new DataView(p.buffer, p.byteOffset, p.byteLength);
    for (let i = 0; i + 1 < p.length; i += 2) pcm[o++] = v.getInt16(i, true) / 32768;
    o += 6400;
  }
  return ecrireWav(pcm.subarray(0, o), 'complet.wav', 16000, new Directory(racine(), id));
}

export function useSeances(): ResumeH[] {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, listeSeances);
}
