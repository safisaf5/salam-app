// Les maqams dans l'app : la voix fredonnée des exercices, les deux avis sur une récitation, et ce qu'on a déjà appris.
import { Asset } from 'expo-asset';
import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { useSyncExternalStore } from 'react';
import { centsDe, type Exemple, type FicheMaqam, type Phrase } from '../donnees/maqams';
import { recitantDe, versetAudio } from '../donnees/recitants';
import { fredonner, type Note } from '../moteur/fredon';
import { reconnaitre, reunir, rouleau, type ModeleMaqam, type Reponse } from '../moteur/maqam';
import { arreterLecture, jouerEnEntier } from './lecture';
import { ecrireJSON, lireJSON } from './stockage';
import { ecrireWav } from './wav';

const modele: ModeleMaqam = require('../donnees/maqam_modele.json');

// ---------- réglages et progrès ----------
interface Garde { aigue?: boolean; oreille: Record<string, [number, number]>; record: number }   // oreille : bonnes réponses, essais
let garde: Garde = { oreille: {}, record: 0, ...lireJSON<Partial<Garde>>('maqams.json') };
const abonnes = new Set<() => void>();
const changer = (g: Partial<Garde>) => { garde = { ...garde, ...g }; ecrireJSON('maqams.json', garde); abonnes.forEach((f) => f()); };
export const useMaqamsGardes = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => garde);
export const choisirAigue = (aigue: boolean) => changer({ aigue });
export const noterOreille = (id: string, juste: boolean, serie: number) => {
  const [b, n] = garde.oreille[id] ?? [0, 0];
  changer({ oreille: { ...garde.oreille, [id]: [b + (juste ? 1 : 0), n + 1] }, record: Math.max(garde.record, serie) });
};

// ---------- entendre ----------
/** note de repos fredonnée, en hertz : au milieu d'une voix d'homme, ou plus haut */
export const reposFredon = () => (garde.aigue ? 233 : 146.8);
export const TEMPS = 0.46;                                     // secondes par temps
export const notesDe = (m: FicheMaqam, p: Phrase, temps = TEMPS): Note[] =>
  p.map((n) => (n ? { cents: centsDe(m, n[0]), duree: n[1] * temps } : { cents: NaN, duree: 0.45 }));
let numero = 0;
/** fredonne une phrase ; vrai quand elle est allée au bout. decalage : en demi-tons, pour ne pas toujours partir de la même note */
export function fredonnerPhrase(m: FicheMaqam, p: Phrase, titre: string, decalage = 0): Promise<boolean> {
  const son = fredonner(notesDe(m, p), reposFredon() * 2 ** (decalage / 12));
  return jouerEnEntier(ecrireWav(son, `fredon-${numero++ % 4}.wav`), 0, null, 1, { titre });
}
/** le degré que la voix fredonnée chante à cet instant */
export function degreA(p: Phrase, t: number): number | null {
  let fin = 0;
  for (const n of p) { fin += n ? n[1] * TEMPS : 0.45; if (t < fin) return n ? n[0] : null; }
  return null;
}
let tour = 0;
/** joue un passage d'un imam, verset après verset */
export async function jouerExemple(e: Exemple, titre: string) {
  const moi = ++tour, r = recitantDe(e.recitant, 'hafs');
  for (let v = e.v1; v <= e.v2; v++) {
    const { url, debut, fin } = await versetAudio(r, e.s, v, 0);
    if (moi !== tour || !(await jouerEnEntier(url, debut, fin, 1, { titre: `${titre} · ${e.s}:${v}` }))) return;
  }
}
export const arreterExemple = () => { tour++; arreterLecture(); };

// ---------- reconnaître ----------
let reseau: Promise<InferenceSession | null> | null = null;
const chargerReseau = () => (reseau ??= (async () => {
  try {
    const a = Asset.fromModule(require('../../assets/model/maqam.onnx'));
    await a.downloadAsync();
    return await InferenceSession.create(a.localUri!.replace(/^file:\/\//, ''), { executionProviders: ['cpu'] });
  } catch (e) { if (__DEV__) console.warn('[salam] maqam.onnx', e); return null; }
})());
/** le maqam d'une mélodie, d'après les deux avis ; sans le réseau (fichier refusé par le téléphone), les portraits suffisent */
export async function avis(h: Float32Array): Promise<Reponse> {
  const r = reconnaitre(h, modele), s = await chargerReseau();
  if (!s || h.length < 50) return r;
  const { x, temps } = rouleau(h);
  const o = await s.run({ melodie: new Tensor('float32', x, [1, 3, temps, 60]) });
  return reunir(r, o.scores.data as Float32Array, modele.noms);
}
