// Niveaux de correction sur de vrais apprenants (RetaSy : récitations jugées correctes ou non par 3 juges).
// Pour chaque niveau : part des récitations jugées correctes où l'app signale au moins une faute (fausse alerte),
// et part des incorrectes signalées. MANIF : manifeste ; RACINE : dossier du projet salam (chemins des WAV).
import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { entendre, type Meta } from '../src/moteur/ecoute.ts';
import { Coran, type Verset } from '../src/moteur/coran.ts';
import { sourate } from '../src/moteur/direct.ts';
import { analyser } from '../src/moteur/analyse.ts';
import type { Niveau } from '../src/moteur/niveaux.ts';

const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')) as Verset[]);
const s0 = await ort.InferenceSession.create(decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname));
const modele = async (mel: Float32Array, T: number, r: number) => {
  const o = await s0.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) });
  return { lp: o.logprobs.data as Float32Array, F: o.logprobs.dims[1], C: o.logprobs.dims[2] };
};
const wav = (f: string) => { const b = readFileSync(f); return Float32Array.from(new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) >> 1), (v) => v / 32768); };
const NIV: Niveau[] = [1, 2, 3, 4, 5];
const t: Record<string, { n: number; signale: number[] }> = { correct: { n: 0, signale: [0, 0, 0, 0, 0] }, in_correct: { n: 0, signale: [0, 0, 0, 0, 0] } };
for (const l of readFileSync(process.env.MANIF!, 'utf8').split('\n').filter(Boolean)) {
  const c = JSON.parse(l);
  if (!(c.jugement in t)) continue;
  const x = wav(`${process.env.RACINE}/${c.wav}`);
  const e = await entendre(x.subarray(0, 16000 * 29), meta, modele, 'hafs');
  const mots = sourate(coran, c.sourate).filter((m) => m.v >= c.de && m.v <= c.a).map((m) => m.mot);
  const b = t[c.jugement]; b.n++;
  for (const n of NIV) {
    const r = analyser(e, { mots, finDeVerset: true, niveau: n, duree: x.length / 16000 });
    if (r.mots.some((m) => !m.ok)) b.signale[n - 1]++;
    if (process.env.DETAIL && n === 1 && c.jugement === 'correct') for (const m of r.mots.filter((m) => !m.ok)) console.log('N1', c.id, m.texte, m.regles.join(','), e.entendu);
  }
}
for (const [k, b] of Object.entries(t)) console.log(k.padEnd(11), b.n, 'récitations ; signalées par niveau :', b.signale.map((v, i) => `${i + 1}:${Math.round(100 * v / b.n)} %`).join('  '));
