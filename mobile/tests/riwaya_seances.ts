// Séances simulées : versets consécutifs d'un récitant, cumul des indices jusqu'à décision (comme dans l'app).
// LISTE : lignes « vraie_lecture<TAB>séance<TAB>wav » ; un fichier WAV entier est découpé en souffles.
import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { entendre, type Meta } from '../src/moteur/ecoute.ts';
import { Coran, type Verset } from '../src/moteur/coran.ts';
import { sourate, Souffles, SR } from '../src/moteur/direct.ts';
import { indexer } from '../src/moteur/recherche.ts';
import { indiceRiwaya, trancher, INDICES_MAX_RIWAYA, SOUFFLES_MAX_RIWAYA } from '../src/moteur/riwaya.ts';

const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const lire = (r: string) => { const v: Verset[] = JSON.parse(readFileSync(new URL(`../assets/coran/${r}.coran`, import.meta.url), 'utf8')); if (r === 'warsh') for (const x of v) x.r = 'warsh'; return new Coran(v); };
const index = Object.fromEntries((['hafs', 'warsh'] as const).map((r) => { const c = lire(r); const mots = []; for (let n = 1; n <= 114; n++) mots.push(...sourate(c, n)); return [r, indexer(mots)]; })) as any;
const charger = async (f: string) => { const s = await ort.InferenceSession.create(f); return async (mel: Float32Array, T: number, r: number) => {
  const o = await s.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) });
  return { lp: o.logprobs.data as Float32Array, F: o.logprobs.dims[1], C: o.logprobs.dims[2] }; }; };
const mod = { hafs: await charger(decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname)), warsh: await charger(decodeURIComponent(new URL('../assets/model/salam-warsh.onnx', import.meta.url).pathname)) };
const wav = (f: string) => { const b = readFileSync(f); return Float32Array.from(new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) >> 1), (v) => v / 32768); };
const seances = new Map<string, { vrai: string; fichiers: string[] }>();
for (const l of readFileSync(process.env.LISTE!, 'utf8').split('\n').filter(Boolean)) {
  const [vrai, id, f] = l.split('\t');
  if (!seances.has(id)) seances.set(id, { vrai, fichiers: [] });
  seances.get(id)!.fichiers.push(f);
}
const bilan: Record<string, Record<string, number>> = {};
for (const [id, { vrai, fichiers }] of seances) {
  const souffles: Float32Array[] = [];
  for (const f of fichiers) {
    const x = wav(f);
    if (fichiers.length > 1) { souffles.push(x); continue; }
    const d = new Souffles({ souffle: (a) => souffles.push(a), suivi: () => {} });
    for (let i = 0; i < x.length; i += 1600) d.pousser(x.subarray(i, i + 1600));
    d.pousser(new Float32Array(SR)); d.finir();
  }
  let cumul = 0, n = 0, choix: string | null = null, vus = 0;
  const trace: string[] = [];
  for (const a of souffles) {
    if (a.length / SR < 1.5) continue;
    vus++;
    const e = { hafs: (await entendre(a.subarray(0, SR * 29), meta, mod.hafs, 'hafs')).entendu, warsh: (await entendre(a.subarray(0, SR * 29), meta, mod.warsh, 'warsh')).entendu };
    const ind = indiceRiwaya(e, index);
    trace.push(ind == null ? '—' : ind.toFixed(2));
    if (vus >= SOUFFLES_MAX_RIWAYA) break;
    if (!ind) continue;
    cumul += ind; n++;
    choix = trancher(cumul);
    if (choix || n >= INDICES_MAX_RIWAYA) break;
  }
  const res = choix == null ? 'indécis' : choix === vrai ? 'juste' : 'FAUX';
  (bilan[vrai] ??= {})[res] = (bilan[vrai][res] ?? 0) + 1;
  console.log(`${vrai}\t${res}\taprès ${vus} souffles\t${id}\t${trace.join(' ')}`);
}
console.log(JSON.stringify(bilan));
