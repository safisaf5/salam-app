import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { Coran } from '../src/moteur/coran.ts';
import { entendre, type Meta } from '../src/moteur/ecoute.ts';
import { corriger, sourate, situer } from '../src/moteur/direct.ts';
const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const sess = await ort.InferenceSession.create(decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname));
const modele = async (mel: Float32Array, T: number, r: number) => { const o = await sess.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) }); return { lp: o.logprobs.data as Float32Array, F: o.logprobs.dims[1] as number, C: o.logprobs.dims[2] as number }; };
const tous = sourate(coran, Number(process.env.SOURATE ?? 2));
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f); const pcm = new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 2);
  const x = await entendre(Float32Array.from(pcm, (v) => v / 32768), meta, modele);
  let s = situer(tous, 0, x.entendu);
  for (let q = 5; q < 400; q += 5) { const t = situer(tous, q, x.entendu); if (t.ecart < s.ecart) s = t; }
  const r = corriger(tous, s.a, x, pcm.length / 16000, 'apprenant');
  if (!r.reconnu) { console.log(f, 'non reconnu'); continue; }
  console.log(f.split('/').pop(), `${tous[r.a].v} → ${tous[r.b - 1].v}`);
  console.log('entendu:', x.entendu);
  console.log('attendu:', tous.slice(r.a, r.b).map((m) => m.ph).join(' '));
  for (const m of r.mots) if (!m.ok) console.log('  ', m.texte, m.regles.join(','), '|', m.remarques.join(' ; '));
}
