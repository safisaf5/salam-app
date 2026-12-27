// Banc Tarawih : une récitation d'imam (sans faute, en principe) passe par la chaîne de l'app comme en mode Prière :
// souffles, modèle, passage situé puis corrigé à la suite du précédent. Chaque faute signalée est une fausse alerte.
// Usage : node tests/tarawih_banc.ts f.wav… (16 kHz mono) ; ALERTES=1 n'affiche que les fautes nettes du bandeau ;
// MODELE=/chemin/model-int8.onnx pour mesurer un autre modèle que celui de l'app (même format d'entrée et de sortie).
import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-node';
import { entendre, type Meta } from '../src/moteur/ecoute.ts';
import { Coran } from '../src/moteur/coran.ts';
import { construire } from '../src/moteur/mushaf.ts';
import { corriger, sourate, Souffles, SR } from '../src/moteur/direct.ts';
import { indexer, chercher, choisir, SUR_MAX } from '../src/moteur/recherche.ts';

const meta: Meta = JSON.parse(readFileSync(new URL('../assets/model/meta.json', import.meta.url), 'utf8'));
const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const m = construire(coran, JSON.parse(readFileSync(new URL('../src/donnees/mushaf.json', import.meta.url), 'utf8')));
const ix = indexer(m.mots);
const sess = await ort.InferenceSession.create(process.env.MODELE || decodeURIComponent(new URL('../assets/model/salam.onnx', import.meta.url).pathname));
const modele = async (mel: Float32Array, T: number, r: number) => {
  const o = await sess.run({ mel: new ort.Tensor('float32', mel, [1, 80, T]), riwaya: new ort.Tensor('int64', BigInt64Array.from([BigInt(r)]), [1]) });
  return { lp: o.logprobs.data as Float32Array, F: o.logprobs.dims[1], C: o.logprobs.dims[2] };
};
const nette = (x: { regles: string[] }) => x.regles.includes('word') || x.regles.length >= 2;
let mots = 0, fautes = 0, alertes = 0;
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f);
  const x = Float32Array.from(new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) >> 1), (v) => v / 32768);
  const souffles: Float32Array[] = [];
  const d = new Souffles({ souffle: (a) => souffles.push(a), suivi: () => {} });
  for (let i = 0; i < x.length; i += 1600) d.pousser(x.subarray(i, i + 1600));
  d.pousser(new Float32Array(SR)); d.finir();
  let s = 0, p = 0;
  console.log(`\n== ${f.split('/').pop()} : ${souffles.length} souffles`);
  for (const a of souffles) {
    const e = await entendre(a.subarray(0, SR * 29), meta, modele);
    const duree = a.length / SR;
    let r = s ? corriger(sourate(coran, s), p, e, duree, 'apprenant') : null;
    if (!r?.reconnu || r.ecart > SUR_MAX) {
      const c = choisir(chercher(ix, e.entendu, 12), s ? m.debutSourate[s] + p : null);
      if (!c || c.d > SUR_MAX) { console.log(`${duree.toFixed(1)}s rien`); continue; }
      s = m.mots[c.a].mot.verset.s;
      r = corriger(sourate(coran, s), c.a - m.debutSourate[s], e, duree, 'apprenant');
      if (!r.reconnu) { console.log(`${duree.toFixed(1)}s non reconnu`); continue; }
    }
    p = r.suivant ?? r.b;
    const fx = r.mots.filter((w) => !w.ok);
    mots += r.mots.length; fautes += fx.length; alertes += fx.filter(nette).length;
    console.log(`${duree.toFixed(1)}s ${s}:${r.mots[0]?.verset}-${r.mots.at(-1)?.verset} ${r.mots.length} mots, ${fx.length} fautes`
      + fx.filter((w) => !process.env.ALERTES || nette(w)).map((w) => `\n   ${w.verset} ${w.texte} ${w.regles.join(',')}${nette(w) ? ' [ALERTE]' : ''}`).join(''));
  }
}
console.log(`\nTOTAL ${mots} mots, ${fautes} fautes (${(1000 * fautes / mots).toFixed(0)} /1000), ${alertes} alertes de prière (${(1000 * alertes / mots).toFixed(0)} /1000)`);
