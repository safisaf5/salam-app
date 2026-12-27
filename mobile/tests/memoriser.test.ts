// Astuces pour mémoriser : les répétitions trouvées par l'app, et chaque repère écrit à la main, vérifiés dans le texte.
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Coran } from '../src/moteur/coran.ts';
import { differences, extraits, lettres, plan, rimeDe, trouver } from '../src/moteur/memoriser.ts';
import { ASTUCES, METHODES } from '../src/donnees/memoriser.ts';
(globalThis as { require?: unknown }).require = createRequire(new URL('../src/donnees/warsh.ts', import.meta.url));
const { versetWarsh } = await import('../src/donnees/warsh.ts');
const lire = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const hafs = new Coran(lire('../assets/coran/hafs.coran')), warsh = new Coran(lire('../assets/coran/warsh.coran'));

// refrains connus
const nb = (c: Coran, s: number) => plan(c, s).refrains[0]?.versets.length ?? 0;
for (const c of [hafs, warsh]) { assert.equal(nb(c, 55), 31); assert.equal(nb(c, 77), 10); assert.equal(nb(c, 54), 4); assert.equal(nb(c, 26), 8); assert.equal(nb(c, 109), 2); assert.equal(nb(c, 112), 0); }
// 55 : 8, 7, 8 et 8 refrains, comme le dit le repère
const r55 = plan(hafs, 55).refrains[0].versets, entre = (a: number, b: number) => r55.filter((v) => v >= a && v <= b).length;
assert.deepEqual([entre(13, 30), entre(31, 45), entre(46, 61), entre(62, 78)], [8, 7, 8, 8]);
// rimes
const rime = (s: number) => plan(hafs, s).rime;
for (const s of [18, 91, 92]) assert.equal(rime(s).part, 1, `rime ${s}`);
assert.ok(hafs.versets.filter((x) => x.s === 91).every((x) => lettres(x.t[x.t.length - 1]).endsWith('ها')));
assert.deepEqual(rime(100).blocs.map((b) => [b.de, b.a]), [[1, 5], [6, 8], [9, 11]]);
assert.equal(rime(1).part, 1); assert.equal(rime(1).lettre, 'نم');   // la Fatiha : n et m se répondent
assert.deepEqual([rime(114).lettre, rime(114).part], ['س', 1]);
assert.equal(rimeDe('وَٱلضُّحَىٰ'), 'ا'); assert.equal(rimeDe('ٱلْقَارِعَةُ'), 'ه'); assert.equal(rimeDe('أَحَدٌ'), 'د');
// débuts : 81 a douze « quand », le verset 9 n'en est pas
assert.deepEqual(plan(hafs, 81).debuts[0].versets, [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13]);
// la première lettre existe pour chaque verset, dans les deux lectures
let versets = 0;
for (const c of [hafs, warsh]) for (let s = 1; s <= 114; s++) for (const r of plan(c, s).reperes) { assert.match(r.lettre, /^[ا-ي]$/, `${s}:${r.v} ${r.mot}`); versets++; }
assert.equal(versets, 6236 + 6214);

// chaque repère écrit à la main tient dans le texte, en Hafs et en Warsh
let cles = 0;
for (const [s, l] of Object.entries(ASTUCES)) for (const a of l) {
  for (const [, v] of a.t.matchAll(/\{(\d+)\}/g)) assert.ok(+v <= hafs.nbVersets(+s), `${s}:${v}`);
  assert.doesNotMatch(a.t.replace(/\{\d+\}/g, ''), /versets? \d|\(\d/, `${s} : numéro non converti`);
  if (!a.cle) continue;
  for (const v of a.v!) {
    assert.ok(trouver(hafs.verset(+s, v).t, a.cle), `${s}:${v} : « ${a.cle} » absent de ${hafs.verset(+s, v).t.map(lettres).join(' ')}`);
    const w = versetWarsh(+s, v);
    if (!trouver(warsh.verset(+s, w).t, a.cle)) console.log(`   en Warsh ${s}:${w} : « ${a.cle} » s'écrit autrement`);
    cles++;
  }
}
// une clé qui promet « N fois » ne doit pas exister ailleurs dans la sourate
for (const [s, cle, n] of [[54, 'ولقد يسرنا القرءان', 4], [77, 'ويل يومئذ للمكذبين', 10], [81, 'اذا', 12], [96, 'ارءيت', 3], [97, 'ليلة القدر', 3], [56, 'افرءيتم', 4], [36, 'وءاية لهم', 3]] as const)
  assert.equal(hafs.versets.filter((x) => x.s === s && (s === 97 ? trouver(x.t, cle) : trouver(x.t, cle)?.[0] === 0)).length, n, `${s} ${cle}`);

// versets qui se ressemblent : les paires existent, et la différence est bien celle qu'on attend
const P: number[][] = lire('../src/donnees/semblables.json');
for (const [s, v, s2, v2] of P) { const a = hafs.verset(s, v).t, b = hafs.verset(s2, v2).t, d = differences(a, b), e = extraits(a, b); assert.ok(a.length - d.a.size >= 1, `${s}:${v} ${s2}:${v2}`); assert.equal(a.length - d.a.size, b.length - d.b.size); assert.ok(e.a[0] < e.a[1] && e.b[0] < e.b[1]); }
const d = differences(hafs.verset(7, 81).t, hafs.verset(27, 55).t);
assert.deepEqual([[...d.a], [...d.b]], [[0, 10], [0, 10]]);
assert.ok(P.some(([s, v, s2, v2]) => s === 2 && v === 5 && s2 === 31 && v2 === 5));
// Warsh : la numérotation change, le verset visé doit rester le même
for (const [s, v, s2, v2] of P) for (const [x, y] of [[s, v], [s2, v2]]) assert.ok(versetWarsh(x, y) >= 1 && versetWarsh(x, y) <= warsh.nbVersets(x), `${x}:${y}`);
assert.equal(new Set(METHODES.map((m) => m.id)).size, METHODES.length);
for (const m of METHODES) assert.ok(m.etapes.length >= 3 && m.appui.length > 30, m.id);
assert.ok(existsSync(new URL('../src/app/memoriser.tsx', import.meta.url)));
// la façon proposée va avec la sourate
const { recitsDe, GROUPES, RECITS } = await import('../src/donnees/histoires.ts');
const { CONSEILS } = await import('../src/donnees/memoriser.ts');
const { conseils } = await import('../src/moteur/memoriser.ts');
const pour = (s: number) => conseils(plan(hafs, s), hafs.versets.filter((x) => x.s === s).map((x) => x.t.length), recitsDe(s).length, P.filter((p) => p[0] === s || p[2] === s).length);
assert.equal(pour(55)[0], 'refrain'); assert.equal(pour(12)[0], 'recit'); assert.ok(pour(100).includes('rime')); assert.ok(pour(112).includes('dun-trait')); assert.ok(pour(2).includes('longs')); assert.ok(pour(81).includes('debuts'));
const compteC: Record<string, number> = {};
for (let s = 1; s <= 114; s++) { const c = pour(s); assert.ok(c.length >= 1 && c.length <= 3, `${s} : ${c}`); for (const k of c) { assert.ok(CONSEILS[k]); compteC[k] = (compteC[k] ?? 0) + 1; } }
// les premières lettres ne sont pas la réponse à tout
assert.ok((compteC.lettres ?? 0) < 40, JSON.stringify(compteC));
// histoires : chacune est dans un groupe et un seul, et ses passages existent
assert.deepEqual(GROUPES.flatMap((g) => g.recits.map((r) => r.id)).sort(), RECITS.map((r) => r.id).sort());
for (const g of GROUPES) assert.ok(g.recits.length >= 2, g.titre);
for (const r of RECITS) for (const [s, v, a] of r.passages) assert.ok(v >= 1 && v <= a && a <= hafs.nbVersets(s), r.id);
console.log('   conseils :', JSON.stringify(compteC), '· groupes :', GROUPES.map((g) => `${g.titre} ${g.recits.length}`).join(', '));
console.log(`mémoriser ok : ${cles} repères vérifiés, ${P.length} paires, ${versets} premières lettres, ${METHODES.length} méthodes`);
