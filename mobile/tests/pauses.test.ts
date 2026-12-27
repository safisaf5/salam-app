// Signes de pause (src/donnees/waqf.json et waqf_warsh.json) : à la place du texte de Tanzil, mot pour mot.
// Avant la version 1.2.0, ils étaient posés quatre mots trop loin (ou perdus) dans le premier verset de 31 sourates.
// Usage : node tests/pauses.test.ts [quran-uthmani.txt de Tanzil] (cherché aussi dans ../core/salam/donnees)
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
type Signes = Record<string, Record<string, string>>;
const lire = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const coran: { s: number; v: number; t: string[] }[] = lire('../assets/coran/hafs.coran');
const W: Signes = lire('../src/donnees/waqf.json'), WW: Signes = lire('../src/donnees/waqf_warsh.json');

assert.deepEqual(W['10:1'], { 0: 'ۚ' });                       // الٓرۚ تِلْكَ…
assert.deepEqual(W['5:1'], { 4: 'ۚ', 17: 'ۗ' });
assert.deepEqual(W['18:1'], { 10: 'ۜ' });                      // عِوَجَاۜ, sakta de Hafs
assert.deepEqual(W['2:2'], { 3: 'ۛ', 4: 'ۛ' });
assert.ok(!Object.values(WW).some((x) => Object.values(x).some((z) => z.includes('\u06DC'))), 'la sakta est propre à Hafs');
for (const x of coran) for (const k of Object.keys(W[`${x.s}:${x.v}`] ?? {})) assert.ok(Number(k) < x.t.length, `${x.s}:${x.v} : signe après la fin`);

const f = [process.argv[2], new URL('../../core/salam/donnees/quran-uthmani.txt', import.meta.url).pathname].find((x) => x && existsSync(x));
if (!f) { console.log('pauses ok (sans le texte de Tanzil : comparaison complète non faite)'); process.exit(0); }
// tout le Coran, mots et signes : mêmes lettres que Tanzil. Trois écarts d'écriture permis : l'espace avant un signe, le
// petit mîm du tanwin (option « tanween » de Tanzil) et le trait d'allongement (option « tatweel »).
const tanzil = new Map(readFileSync(f, 'utf8').split('\n').map((l) => l.trim().match(/^(\d+)\|(\d+)\|(.*)$/)).filter((m) => m).map((m) => [`${m![1]}:${m![2]}`, m![3]] as const));
const plat = (t: string) => t.replace(/[ ۞۩\u0640]/g, '').replace(/([\u064B-\u064D])[\u06ED\u06E2]/g, '$1');
for (const x of coran) {
  let t = tanzil.get(`${x.s}:${x.v}`)!;
  if (x.v === 1 && x.s !== 1 && x.s !== 9) t = t.split(' ').slice(4).join(' ');
  assert.equal(plat(x.t.map((m, k) => m + (W[`${x.s}:${x.v}`]?.[k] ?? '')).join('')), plat(t), `${x.s}:${x.v}`);
}
console.log(`pauses ok (${coran.length} versets identiques à Tanzil)`);
