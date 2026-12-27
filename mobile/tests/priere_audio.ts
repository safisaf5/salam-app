// Banc « prière » : un enregistrement de prière passe par la chaîne de l'app (souffles, modèle), puis chaque souffle
// est classé comme en mode Prière : formule reconnue, passage du Coran trouvé, ou rien. Usage : node tests/priere_audio.ts f.wav…
import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { entendre, type Meta } from '../src/moteur/ecoute.ts';
import { Coran } from '../src/moteur/coran.ts';
import { construire } from '../src/moteur/mushaf.ts';
import { Reechantillonneur, Souffles, SR } from '../src/moteur/direct.ts';
import { indexer, chercher, choisir, SUR_MAX } from '../src/moteur/recherche.ts';
import { formule, FORMULES } from '../src/moteur/priere.ts';

const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const m = construire(coran, JSON.parse(readFileSync(new URL('../src/donnees/mushaf.json', import.meta.url), 'utf8')));
const ix = indexer(m.mots);
const sess = await ort.InferenceSession.create(decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname));
const modele = async (mel: Float32Array, T: number, r: number) => {
  const o = await sess.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) });
  return { lp: o.logprobs.data as Float32Array, F: o.logprobs.dims[1], C: o.logprobs.dims[2] };
};
function lire(f: string) {
  const b = readFileSync(f), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = 12, sr = 16000, debut = 44, n = 0;
  while (o + 8 <= b.length) {
    const id = b.toString('ascii', o, o + 4), t = v.getUint32(o + 4, true);
    if (id === 'fmt ') sr = v.getUint32(o + 12, true);
    if (id === 'data') { debut = o + 8; n = Math.floor(t / 2); break; }
    o += 8 + t + (t & 1);
  }
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = v.getInt16(debut + i * 2, true) / 32768;
  return { x, sr };
}
for (const f of process.argv.slice(2)) {
  const { x, sr } = lire(f);
  const souffles: { a: Float32Array; t: number }[] = []; let t = 0;
  const d = new Souffles({ souffle: (a) => souffles.push({ a, t: t / SR - a.length / SR }), suivi: () => {} });
  const r = new Reechantillonneur(sr);
  for (let i = 0; i < x.length; i += 1600) { const c = r.convertir(x.subarray(i, i + 1600)); t += c.length; d.pousser(c); }
  d.pousser(new Float32Array(SR)); d.finir();
  console.log(`\n== ${f.split('/').pop()} : ${souffles.length} souffles`);
  for (const { a, t: t0 } of souffles) {
    const e = await entendre(a.subarray(0, SR * 29), meta, modele);
    const q = e.entendu ?? '';
    const fo = formule(q);
    const c = choisir(chercher(ix, q, 12), null);
    const coranOk = c && c.d <= SUR_MAX ? `${m.mots[c.a].mot.verset.s}:${m.mots[c.a].v} d=${c.d.toFixed(2)}${c.rivaux ? ' ambigu' : ''}` : '';
    const tag = fo ? `FORMULE ${FORMULES[fo.f].nom} (${fo.ecart.toFixed(2)})` : coranOk ? `CORAN ${coranOk}` : 'rien';
    const mm = Math.floor(t0 / 60), ss = Math.floor(t0 % 60).toString().padStart(2, '0');
    console.log(`${mm}:${ss} ${(a.length / SR).toFixed(1)}s ${tag.padEnd(44)} ${q.slice(0, 70)}`);
  }
}
