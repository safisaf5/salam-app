// Mel + réseau + décodage CTC en TypeScript, comparés à moteur.entendre (Python) sur de vrais enregistrements.
import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { melLog, entendre, type Meta } from '../src/moteur/ecoute.ts';
const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const cas = JSON.parse(readFileSync(new URL('./donnees/ecoute.json', import.meta.url), 'utf8'));
const sess = await ort.InferenceSession.create(decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname));
const modele = async (mel: Float32Array, T: number, r: number) => {
  const o = await sess.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) });
  const lp = o.logprobs; return { lp: lp.data as Float32Array, F: lp.dims[1], C: lp.dims[2] };
};
let ok = 0;
for (const c of cas) {
  const x = Float32Array.from(c.audio, (v: number) => v / 32768);
  const pad = new Float32Array(x.length + 12800); pad.set(x, 6400);
  const t0 = performance.now();
  const { mel, T } = melLog(pad, meta);
  const tm = performance.now() - t0;
  const ech = [[0, 0], [10, 5], [40, 50], [79, T - 1], [60, Math.floor(T / 2)]].map(([b, t]) => mel[b * T + t]);
  const ecartMel = Math.max(...ech.map((v, i) => Math.abs(v - c.mel_echantillon[i])));
  const somme = mel.reduce((a, b) => a + b, 0);
  const e = await entendre(x, meta, modele);
  const meme = e.entendu === c.entendu;
  if (meme && T === c.mel_T) ok++;
  console.log(`${c.id}: T ${T}/${c.mel_T}, écart mel ${ecartMel.toExponential(1)}, somme ${somme.toFixed(1)}/${c.mel_somme.toFixed(1)}, mel ${tm.toFixed(0)} ms, entendu ${meme ? 'identique' : 'DIFFÉRENT\n  ts ' + e.entendu + '\n  py ' + c.entendu}`);
}
console.log(`ecoute identique : ${ok}/${cas.length}`);
