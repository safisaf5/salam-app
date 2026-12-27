// « Mon Coran enregistré » : pour qui veut enregistrer tout le Coran de sa voix, un verset récité sans faute peut
// être gardé. Un fichier WAV par verset (16 kHz mono) dans Documents/coran-enregistre/<lecture>/, et une fiche
// par lecture : quand, à quel niveau il a été jugé, sa durée. Un meilleur enregistrement remplace l'ancien.
import { ecrireJSON, lireJSON } from './stockage';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import type { MotCorrige } from '../moteur/direct';

export interface Prise { quand: number; niveau: number; duree: number }
type Fiche = Record<string, Prise>;           // « s:v » → prise
/** versets prêts à garder, tirés d'un souffle sans faute */
export interface Proposition { riwaya: string; s: number; niveau: number; versets: { v: number; pcm: Float32Array }[]; remplace: number }

const SR = 16000;
const dossier = (riwaya: string) => {
  const racine = new Directory(Paths.document, 'coran-enregistre');
  if (!racine.exists) racine.create();
  const d = new Directory(racine, riwaya);
  if (!d.exists) d.create();
  return d;
};
const fiches: Record<string, Fiche> = {};
const abonnes = new Set<() => void>();
let version = 0;
function lire(riwaya: string): Fiche {
  if (fiches[riwaya]) return fiches[riwaya];
  let f: Fiche = {};
  f = lireJSON<typeof f>(`coran-enregistre-${riwaya}.json`) ?? f;
  return (fiches[riwaya] = f);
}
function ecrire(riwaya: string) {
  ecrireJSON(`coran-enregistre-${riwaya}.json`, fiches[riwaya]);
  version++; abonnes.forEach((f) => f());
}

export const priseDe = (riwaya: string, s: number, v: number): Prise | undefined => lire(riwaya)[`${s}:${v}`];
export const prises = (riwaya: string): Fiche => lire(riwaya);
export const uriDe = (riwaya: string, s: number, v: number) => new File(dossier(riwaya), `${s}-${v}.wav`).uri;
export const useVersionCoranEnregistre = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => version);

/** les versets complets et sans faute d'un souffle, découpés dans son audio ; null s'il n'y a rien de nouveau à garder.
 *  versetsDe(v) : places des mots du verset v dans la sourate. On ne propose un verset déjà gardé que s'il a été jugé
 *  à un niveau plus exigeant. */
export function proposer(riwaya: string, s: number, mots: MotCorrige[], audio: Float32Array, niveau: number,
  placesDu: (v: number) => number[]): Proposition | null {
  const parVerset = new Map<number, MotCorrige[]>();
  for (const m of mots) { if (!parVerset.has(m.verset)) parVerset.set(m.verset, []); parVerset.get(m.verset)!.push(m); }
  const vs = [...parVerset.keys()].sort((a, b) => a - b);
  const gardes: Proposition['versets'] = [];
  let remplace = 0;
  vs.forEach((v, k) => {
    const ms = parVerset.get(v)!;
    const toutes = placesDu(v);
    const vus = new Set(ms.map((m) => m.place));
    if (!toutes.length || toutes.some((p) => !vus.has(p))) return;                  // verset incomplet
    if (ms.some((m) => !m.ok || m.conseils.length)) return;                        // pas parfait
    const t0 = Math.min(...ms.map((m) => m.debut ?? Infinity)), t1 = Math.max(...ms.map((m) => m.fin ?? -Infinity));
    if (!(t0 < t1)) return;
    const avant = priseDe(riwaya, s, v);
    if (avant && avant.niveau >= niveau) return;
    if (avant) remplace++;
    // marges : jusqu'à mi-chemin du verset voisin, sans dépasser 0,4 s
    const prec = k > 0 ? Math.max(...parVerset.get(vs[k - 1])!.map((m) => m.fin ?? 0)) : 0;
    const suiv = k < vs.length - 1 ? Math.min(...parVerset.get(vs[k + 1])!.map((m) => m.debut ?? Infinity)) : audio.length / SR;
    const a = Math.max(0, t0 - Math.min(0.4, (t0 - prec) / 2)), b = Math.min(audio.length / SR, t1 + Math.min(0.4, (suiv - t1) / 2));
    gardes.push({ v, pcm: audio.slice(Math.floor(a * SR), Math.ceil(b * SR)) });
  });
  return gardes.length ? { riwaya, s, niveau, versets: gardes, remplace } : null;
}

/** garde une prise mise de côté (lib/aTrier.ts) ; elle remplace l'ancienne du même verset */
export function adopter(riwaya: string, s: number, v: number, prise: File, fiche: Prise) {
  const ici = new File(dossier(riwaya), `${s}-${v}.wav`);
  try { if (!prise.exists) return; if (ici.exists) ici.delete(); prise.copySync(ici); } catch (e) { console.warn('[salam] garder', e); return; }
  lire(riwaya)[`${s}:${v}`] = fiche;
  ecrire(riwaya);
}

export function effacer(riwaya: string, s: number, v: number) {
  const f = lire(riwaya);
  try { const x = new File(dossier(riwaya), `${s}-${v}.wav`); if (x.exists) x.delete(); } catch { /* déjà parti */ }
  delete f[`${s}:${v}`];
  ecrire(riwaya);
}

