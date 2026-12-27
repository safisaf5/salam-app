// Pages du mushaf, recherche dans tout le Coran, formules de la prière.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import { Coran } from '../src/moteur/coran.ts';
import { construire } from '../src/moteur/mushaf.ts';
import { indexer, chercher } from '../src/moteur/recherche.ts';
import { formule } from '../src/moteur/priere.ts';

const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const m = construire(coran, JSON.parse(readFileSync(new URL('../src/donnees/mushaf.json', import.meta.url), 'utf8')));
const t0 = Date.now();
const ix = indexer(m.mots);
console.log('mots', m.mots.length, 'pages', m.nbPages, 'index ms', Date.now() - t0);
const p = m.place(78, 31);
assert.equal(m.pageDe(p), 583); assert.equal(m.juzDe(p), 30); assert.equal(m.hizbDe(p), 59);
assert.equal(m.pageDe(m.place(1, 1)), 1); assert.equal(m.pageDe(m.place(2, 1)), 2); assert.equal(m.pageDe(m.place(114, 6)), 604);
console.log('ph exemples', m.mots.slice(0, 7).map((x) => x.ph).join(' | '));
// recherche : passages pris au hasard, sons de 4 à 8 mots
let ok = 0, n = 0, ms = 0;
for (let k = 0; k < 60; k++) {
  const a = Math.floor((k * 1237.77) % (m.mots.length - 10)), l = 4 + (k % 5);
  const q = m.mots.slice(a, a + l).map((x) => x.ph).join('');
  const t = Date.now(); const r = chercher(ix, q); ms += Date.now() - t;
  n++; const bon = r[0] && (r[0][1] === a || m.mots[r[0][1]].ph === m.mots[a].ph);
  if (bon) ok++;
}
console.log(`recherche ${ok}/${n}, ${Math.round(ms / n)} ms par souffle`);
assert.ok(ok / n > 0.85);
for (const [s, attendu] of [['ءَللَااهُءَكبَر', 'takbir'], ['سَمِعَللَااهُلِمَنحَمِدَه', 'tasmi'], ['ءَاامِۦۦن', 'amin']] as const)
  assert.equal(formule(s)?.f, attendu);
assert.equal(formule(m.mots.slice(m.place(2, 255), m.place(2, 255) + 6).map((x) => x.ph).join('')), null);
console.log('formules ok');

// passages répétés : seul, « فبأي آلاء ربكما تكذبان » est ambigu ; avec le verset d'avant, ou en suivant la récitation, il ne l'est plus
{
  const { choisir } = await import('../src/moteur/recherche.ts');
  const ph = (s: number, v1: number, v2: number) => m.mots.filter((x) => x.mot.verset.s === s && x.v >= v1 && x.v <= v2).map((x) => x.ph).join('');
  const seul = choisir(chercher(ix, ph(55, 13, 13), 12), null)!;
  assert.ok(seul.rivaux > 0, 'verset répété seul : doit être ambigu');
  const deux = choisir(chercher(ix, ph(55, 12, 13), 12), null)!;
  assert.equal(deux.rivaux, 0); assert.equal(m.mots[deux.a].mot.verset.s, 55); assert.equal(m.mots[deux.a].v, 12);
  // on récitait 55:20 : la reprise du refrain est 55:21, pas un autre
  const suivi = choisir(chercher(ix, ph(55, 21, 21), 12), m.place(55, 21))!;
  assert.equal(suivi.rivaux, 0); assert.equal(m.mots[suivi.a].v, 21);
  console.log('passages répétés ok');
}
