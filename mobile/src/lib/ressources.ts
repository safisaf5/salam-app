// Ce qui est livré avec l'app et chargé une fois : un modèle par lecture (ONNX, 23 Mo chacun : salam.onnx pour Hafs,
// salam-warsh.onnx entraîné sur Warsh), le Coran phonétique Hafs ou Warsh (9 Mo chacun).
import { Asset } from 'expo-asset';
import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { Coran, type Verset } from '../moteur/coran.ts';
import type { Meta, Modele as Reseau } from '../moteur/ecoute.ts';
import { ecrireJSON, lireJSON } from './stockage';
import { sourate, type MotSourate } from '../moteur/direct.ts';
import { indexer, type Index } from '../moteur/recherche.ts';
import { debutsSourates, motsBasmala } from '../moteur/priere.ts';

const meta: Meta = require('../../assets/model/meta.json');

/** regler : reprend le même modèle avec un autre nombre de fils de calcul */
type Modele = Reseau & { regler?: (fils: number) => Promise<void> };
export type Riwaya = 'hafs' | 'warsh';
export interface Ressources { coran: Coran; meta: Meta; modele: Modele; riwaya: Riwaya }
const modeles: Partial<Record<Riwaya, Promise<Modele>>> = {};
let mel: Promise<Modele['mel']> | null = null;
const corans: Partial<Record<Riwaya, Promise<Coran>>> = {};

async function local(module: number): Promise<string> {
  const a = Asset.fromModule(module);
  await a.downloadAsync();
  if (!a.localUri) throw new Error(`fichier introuvable : ${a.name}`);
  return a.localUri;
}

const FICHIERS: Record<Riwaya, number> = {
  hafs: require('../../assets/coran/hafs.coran'),
  warsh: require('../../assets/coran/warsh.coran'),
};

const MODELES: Record<Riwaya, number> = {
  hafs: require('../../assets/model/salam.onnx'),
  warsh: require('../../assets/model/salam-warsh.onnx'),
};

// le mel en ONNX, commun aux deux modèles : sans lui (fichier absent ou refusé), on garde le calcul en JavaScript
async function chargerMel(): Promise<Modele['mel']> {
  try {
    const m = await InferenceSession.create((await local(require('../../assets/model/mel.onnx'))).replace(/^file:\/\//, ''), { executionProviders: ['cpu'] });
    return async (x) => {
      const o = (await m.run({ audio: new Tensor('float32', x, [x.length]) })).logmel;
      return { logmel: o.data as Float32Array, n: o.dims[1] as number };
    };
  } catch (e) { if (__DEV__) console.warn('[salam] mel.onnx', e); return undefined; }
}

// Combien de cœurs faire travailler ? Un iPhone en a deux rapides et quatre lents, chaque Android est différent : attendre les
// lents peut coûter plus qu'ils ne rapportent. L'app l'essaie une fois par version, au calme, et garde le plus rapide.
// 0 : le choix d'onnxruntime.
interface Calcul { version: string; fils: number; ms: number }
let calcul = lireJSON<Calcul>('calcul.json');
const VERSION = Constants.expoConfig?.version ?? '';
const ouvrir = async (riwaya: Riwaya, fils: number) => InferenceSession.create((await local(MODELES[riwaya])).replace(/^file:\/\//, ''), {
  executionProviders: ['cpu'], graphOptimizationLevel: 'all', ...(fils ? { intraOpNumThreads: fils } : {}),
});
const lancer = (sess: InferenceSession, mel: Float32Array, T: number, riwaya: number) => sess.run({
  mel: new Tensor('float32', mel, [1, 80, T]),
  riwaya: new Tensor('int64', BigInt64Array.from([BigInt(riwaya)]), [1]),
});

async function chargerModele(riwaya: Riwaya): Promise<Modele> {
  let fils = calcul?.fils ?? 0, sess = await ouvrir(riwaya, fils), enCours = 0;
  const f: Modele = async (mel, T, riwaya) => {
    enCours++;
    try {
      const lp = (await lancer(sess, mel, T, riwaya)).logprobs;
      return { lp: lp.data as Float32Array, F: lp.dims[1] as number, C: lp.dims[2] as number };
    } finally { enCours--; }
  };
  f.regler = async (n) => {
    if (n === fils) return;
    const neuf = await ouvrir(riwaya, n), vieux = sess;
    sess = neuf; fils = n;
    if (!enCours) await vieux.release();
  };
  if (!mel) mel = chargerMel();
  f.mel = await mel;
  return f;
}

/** essaie 2, 4 fils et le choix d'onnxruntime sur 5 s de son ; s'arrête dès que continuer() dit non (on récite) */
export async function calibrer(r: Ressources, continuer: () => boolean) {
  if (calcul?.version === VERSION) return;
  const T = 500, mel = Float32Array.from({ length: 80 * T }, (_, i) => Math.sin(i * 0.37) * 0.8), essais: Calcul[] = [];
  for (const fils of [2, 4, 0]) {
    if (!continuer()) return;
    const sess = await ouvrir(r.riwaya, fils), t: number[] = [];
    for (let i = 0; i < 6 && continuer(); i++) { const t0 = performance.now(); await lancer(sess, mel, T, 0); t.push(performance.now() - t0); }
    await sess.release();
    if (t.length < 6) return;
    essais.push({ version: VERSION, fils, ms: Math.round(t.slice(1).sort((x, y) => x - y)[2]) });
  }
  // moins de fils à vitesse presque égale : moins de batterie
  const mieux = essais.reduce((a, b) => (b.ms < 0.92 * a.ms ? b : a));
  if (__DEV__ || process.env.EXPO_PUBLIC_SALAM_ESSAI) console.log('[salam] calcul', JSON.stringify(essais), '→', mieux.fils);
  calcul = mieux; ecrireJSON('calcul.json', mieux);
  if (continuer()) for (const m of Object.values(modeles)) await (await m)?.regler?.(mieux.fils);
}

async function chargerCoran(riwaya: Riwaya): Promise<Coran> {
  const versets: Verset[] = JSON.parse(new File(await local(FICHIERS[riwaya])).textSync());
  if (riwaya === 'warsh') for (const v of versets) v.r = 'warsh';
  return new Coran(versets);
}

const unique = <T,>(f: () => Promise<T>, garder: (p: Promise<T> | null) => void) => {
  const p = f(); p.catch(() => garder(null)); return p;
};

/** le texte seul, sans attendre le modèle */
export const texteDuCoran = (riwaya: Riwaya): Promise<Coran> => (corans[riwaya] ??= unique(() => chargerCoran(riwaya), () => { delete corans[riwaya]; }));

export async function ressources(riwaya: Riwaya = 'hafs'): Promise<Ressources> {
  if (!modeles[riwaya]) modeles[riwaya] = unique(() => chargerModele(riwaya), () => { delete modeles[riwaya]; });
  const [m, coran] = await Promise.all([modeles[riwaya]!, texteDuCoran(riwaya)]);
  return { coran, meta, modele: m, riwaya };
}

/** tout le Coran d'une lecture, mot à mot, indexé pour chercher un passage n'importe où (construit une fois).
 *  debuts : les premiers mots des sourates, et celui de 1:2 en Hafs (on commence souvent la Fatiha après la basmala) */
export interface CoranEntier { mots: MotSourate[]; debutSourate: number[]; debuts: Set<number>; index: Index }
const entiers: Partial<Record<Riwaya, CoranEntier>> = {};
export function toutLeCoran(r: Ressources, mots?: MotSourate[]): CoranEntier {
  const fait = entiers[r.riwaya];
  if (fait) return fait;
  if (!mots) { mots = []; for (let n = 1; n <= 114; n++) mots.push(...sourate(r.coran, n)); }
  const debutSourate = debutsSourates(mots), debuts = new Set(debutSourate.slice(1, 115));
  debuts.add(motsBasmala(mots.slice(0, debutSourate[2])));
  return (entiers[r.riwaya] = { mots, debutSourate, debuts, index: indexer(mots) });
}

/** pour reconnaître la lecture : les deux modèles et tout le Coran indexé dans les deux lectures (construit une fois) */
export interface Lectures { modeles: Record<Riwaya, Modele>; index: Record<Riwaya, Index> }
let lectures: Promise<Lectures> | null = null;
export function deuxLectures(): Promise<Lectures> {
  if (!lectures) lectures = unique(async () => {
    const [h, w] = await Promise.all([ressources('hafs'), ressources('warsh')]);
    // un index à la fois, en rendant la main entre les deux : le micro et le suivi tournent déjà
    const hafs = toutLeCoran(h).index;
    await new Promise((ok) => setTimeout(ok, 0));
    return { modeles: { hafs: h.modele, warsh: w.modele }, index: { hafs, warsh: toutLeCoran(w).index } };
  }, (p) => { lectures = p; });
  return lectures;
}
