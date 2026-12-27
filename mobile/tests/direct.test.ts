// Bout en bout sur le Mac : un enregistrement passe par la même chaîne que dans l'app
// (rééchantillonnage, découpe en souffles, mel + modèle, correction). Usage : node tests/direct.test.ts fichier.wav [sourate]
import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { entendre, type Meta } from '../src/moteur/ecoute.ts';
import { Coran } from '../src/moteur/coran.ts';
import { corriger, Reechantillonneur, sourate, Souffles, SR } from '../src/moteur/direct.ts';

const [fichier, num = '1'] = process.argv.slice(2);
const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const sess = await ort.InferenceSession.create(decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname));
const modele = async (mel: Float32Array, T: number, r: number) => {
  const o = await sess.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) });
  return { lp: o.logprobs.data as Float32Array, F: o.logprobs.dims[1], C: o.logprobs.dims[2] };
};

// WAV 16 bits
const b = readFileSync(fichier), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
let o = 12, sr = 16000, ch = 1, debut = 44, n = 0;
while (o + 8 <= b.length) {
  const id = b.toString('ascii', o, o + 4), t = v.getUint32(o + 4, true);
  if (id === 'fmt ') { ch = v.getUint16(o + 10, true); sr = v.getUint32(o + 12, true); }
  if (id === 'data') { debut = o + 8; n = Math.floor(t / 2 / ch); break; }
  o += 8 + t + (t & 1);
}
const x = new Float32Array(n);
for (let i = 0; i < n; i++) x[i] = v.getInt16(debut + i * 2 * ch, true) / 32768;

const tous = sourate(coran, Number(num));
const souffles: Float32Array[] = [];
let suivis = 0;
const d = new Souffles({ souffle: (a) => souffles.push(a), suivi: () => suivis++ });
const r = new Reechantillonneur(sr);
for (let i = 0; i < n; i += 1600) d.pousser(r.convertir(x.subarray(i, i + 1600)));
d.pousser(new Float32Array(SR)); d.finir();
console.log(`${(n / sr).toFixed(1)} s à ${sr} Hz → ${souffles.length} souffles, ${suivis} suivis`);

let p = 0;
for (const [k, a] of souffles.entries()) {
  const e = await entendre(a.subarray(0, SR * 29), meta, modele);
  const c = corriger(tous, p, e, a.length / SR, 'apprenant');
  if (!c.reconnu) { console.log(`souffle ${k + 1} (${(a.length / SR).toFixed(1)} s) : non reconnu (${c.raison}) « ${c.entendu ?? ''} »`); continue; }
  const fautes = c.mots.filter((m) => !m.ok || m.conseils.length);
  console.log(`souffle ${k + 1} (${(a.length / SR).toFixed(1)} s) : mots ${c.a}–${c.b}, écart ${c.ecart.toFixed(2)}, ${fautes.length} remarque(s)`);
  for (const f of fautes) console.log(`   ${f.ok ? 'conseil' : 'FAUTE  '} v${f.verset} ${f.texte} : ${[...f.remarques, ...f.conseils].join(' | ')}`);
  p = c.suivant ?? c.b;
}
