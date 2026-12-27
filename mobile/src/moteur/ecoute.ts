// Ce que le modèle entend : mel log de Whisper (80 bandes, comme faster_whisper.FeatureExtractor sans remplissage
// à 30 s), puis décodage CTC glouton (moteur.entendre). Le modèle lui-même est passé par `Modele` : onnxruntime
// React Native sur le téléphone, onnxruntime-node dans les tests.
import type { Entendu } from './analyse.ts';

export const SR = 16000;
const N_FFT = 400, HOP = 160, AVANT = Math.round(SR * 0.4);

export interface Meta { melBandes: [number, number[]][]; phonemes: string[]; riwayat: string[]; blank: number; modele: string }
/** exécute le réseau : mel [80 × T] → log-probabilités [F × C] */
export type Modele = ((mel: Float32Array, T: number, riwaya: number) => Promise<{ lp: Float32Array; F: number; C: number }>) & {
  /** mel.onnx (scripts/mel_onnx.py) : le même mel log calculé par onnxruntime, ~30 fois plus vite que melLog sous Hermes.
   *  Rend log10 de la puissance [80 × n], avant normalisation. */
  mel?: (x: Float32Array) => Promise<{ logmel: Float32Array; n: number }>;
};

// FFT complexe à base mixte (400 = 2⁴ · 5²), tables précalculées
const COS = new Float64Array(N_FFT), SIN = new Float64Array(N_FFT);
for (let k = 0; k < N_FFT; k++) { COS[k] = Math.cos((2 * Math.PI * k) / N_FFT); SIN[k] = -Math.sin((2 * Math.PI * k) / N_FFT); }
const FENETRE = new Float64Array(N_FFT);
for (let n = 0; n < N_FFT; n++) FENETRE[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N_FFT);

// La récursion d'origine (qui allouait des tableaux à chaque appel) est déroulée une fois pour toutes : l'ordre
// des feuilles (permutation) et, pour chaque étage, les indices des facteurs de rotation. Mêmes sommes, dans le même
// ordre : le spectre est identique, environ dix fois plus vite.
const ETAGES: { n: number; p: number; m: number; idx: Int32Array }[] = [];
const PERM = new Int32Array(N_FFT);
(function plan(n: number, pas: number, off: number, oOff: number) {
  if (n === 1) { PERM[oOff] = off; return; }
  const p = n % 2 === 0 ? 2 : n % 5 === 0 ? 5 : n, m = n / p;
  if (!ETAGES.some((e) => e.n === n)) {
    const idx = new Int32Array(n * p);
    for (let k = 0; k < n; k++) for (let r = 0; r < p; r++) idx[k * p + r] = (r * k * pas) % N_FFT;
    ETAGES.push({ n, p, m, idx });
  }
  for (let r = 0; r < p; r++) plan(m, pas * p, off + r * pas, oOff + r * m);
})(N_FFT, 1, 0, 0);
ETAGES.sort((a, b) => a.n - b.n);
const A_RE = new Float64Array(N_FFT), A_IM = new Float64Array(N_FFT), T_RE = new Float64Array(N_FFT), T_IM = new Float64Array(N_FFT);

/** spectre de puissance d'une trame de 400 échantillons (201 cases) */
function puissance(trame: Float64Array, out: Float64Array) {
  for (let i = 0; i < N_FFT; i++) { const j = PERM[i]; A_RE[i] = trame[j] * FENETRE[j]; A_IM[i] = 0; }
  for (const { n, p, m, idx } of ETAGES) {
    for (let o = 0; o < N_FFT; o += n) {
      for (let k = 0; k < n; k++) {
        let sr = 0, si = 0;
        const km = o + (k % m);
        for (let r = 0; r < p; r++) {
          const w = idx[k * p + r], xr = A_RE[km + r * m], xi = A_IM[km + r * m];
          sr += xr * COS[w] - xi * SIN[w];
          si += xr * SIN[w] + xi * COS[w];
        }
        T_RE[k] = sr; T_IM[k] = si;
      }
      for (let k = 0; k < n; k++) { A_RE[o + k] = T_RE[k]; A_IM[o + k] = T_IM[k]; }
    }
  }
  for (let k = 0; k <= N_FFT / 2; k++) out[k] = A_RE[k] * A_RE[k] + A_IM[k] * A_IM[k];
}

/** mel log normalisé de Whisper : [80 × T] rangé bande par bande */
export function melLog(x: Float32Array, meta: Meta): { mel: Float32Array; T: number } {
  const L = x.length, P = N_FFT / 2;
  const at = (i: number) => (i < 0 ? x[-i] : i >= L ? x[2 * (L - 1) - i] : x[i]);  // réflexion (np.pad reflect)
  const T0 = Math.floor(L / HOP);  // 1 + L/HOP trames, la dernière retirée
  const T = Math.min(3000, Math.floor(T0 / 2) * 2);
  const mel = new Float32Array(80 * T);
  const trame = new Float64Array(N_FFT), pw = new Float64Array(P + 1);
  let max = -Infinity;
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < N_FFT; i++) trame[i] = at(t * HOP + i - P);
    puissance(trame, pw);
    for (let b = 0; b < 80; b++) {
      const [a, w] = meta.melBandes[b];
      let s = 0;
      for (let j = 0; j < w.length; j++) s += w[j] * pw[a + j];
      const v = Math.log10(Math.max(s, 1e-10));
      mel[b * T + t] = v;
      if (v > max) max = v;
    }
  }
  for (let i = 0; i < mel.length; i++) mel[i] = (Math.max(mel[i], max - 8) + 4) / 4;
  return { mel, T };
}

/** melLog à partir de la sortie de mel.onnx : mêmes T trames, même normalisation */
export async function melRapide(x: Float32Array, calcul: NonNullable<Modele['mel']>): Promise<{ mel: Float32Array; T: number }> {
  const T = Math.min(3000, Math.floor(Math.floor(x.length / HOP) / 2) * 2);
  const { logmel, n } = await calcul(x);
  const mel = new Float32Array(80 * T);
  let max = -Infinity;
  for (let b = 0; b < 80; b++) for (let t = 0; t < T; t++) { const v = logmel[b * n + t]; mel[b * T + t] = v; if (v > max) max = v; }
  for (let i = 0; i < mel.length; i++) mel[i] = (Math.max(mel[i], max - 8) + 4) / 4;
  return { mel, T };
}

/** moteur.entendre : silence de 0,4 s autour, mel, réseau, meilleur chemin CTC (blanc = 0, répétitions fondues) */
export async function entendre(audio: Float32Array, meta: Meta, modele: Modele, riwaya = 'hafs'): Promise<Entendu> {
  const x = new Float32Array(audio.length + 2 * AVANT);
  x.set(audio, AVANT);
  const t0 = Date.now();
  const { mel, T } = modele.mel ? await melRapide(x, modele.mel) : melLog(x, meta);
  if (T < 2) return { entendu: '', probs: [], temps: [0] };
  const t1 = Date.now();
  const { lp, F, C } = await modele(mel, T, meta.riwayat.indexOf(riwaya));
  if ((globalThis as any).__DEV__) console.log('[salam] chrono', (audio.length / SR).toFixed(1), 's : mel', t1 - t0, 'ms, réseau', Date.now() - t1, 'ms');
  const pas = x.length / SR / F;
  let entendu = '';
  const probs: number[] = [], temps: number[] = [];
  let prec = 0, dernier = -1;
  for (let t = 0; t < F; t++) {
    let i = 0, m = lp[t * C];
    for (let c = 1; c < C; c++) if (lp[t * C + c] > m) { m = lp[t * C + c]; i = c; }
    if (i !== prec && i !== 0) {
      entendu += meta.phonemes[i - 1];
      probs.push(Math.exp(m));
      temps.push((t + 0.5) * pas - AVANT / SR);
    }
    if (i !== 0) dernier = t;
    prec = i;
  }
  temps.push(dernier >= 0 ? (dernier + 1) * pas - AVANT / SR : 0);
  return { entendu, probs, temps };
}
