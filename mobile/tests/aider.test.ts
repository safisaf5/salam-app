import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { controler, etapes, EXPRES, LECTURES } from '../src/donnees/aider.ts';
const coran: { s: number; v: number; t: string[] }[] = JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8'));
const mot = (s: number, v: number, m: number) => coran.find((x) => x.s === s && x.v === v)!.t[m - 1];
// chaque passage existe, chaque identifiant est unique (il nomme le fichier du son)
for (const e of [...LECTURES, ...EXPRES]) for (let v = e.de; v <= e.a; v++) assert.ok(coran.some((x) => x.s === e.s && x.v === v), `${e.s}:${v}`);
assert.equal(new Set([...LECTURES, ...EXPRES].map((e) => e.id)).size, LECTURES.length + EXPRES.length);
// la lettre à changer est bien dans le mot visé, et celui-ci n'est jamais un nom d'Allah
for (const e of EXPRES) {
  const c = e.consigne!, m = mot(e.s, e.de, c.mot);
  assert.ok(m, e.id);
  if (c.type === 'lettre.substitution') assert.ok(m.includes(c.attendu), `${e.id} : ${m}`);
  assert.ok(!/ٱللَّه|لِلَّه|ٱلرَّحْم|ٱلرَّحِيم|رَبّ/.test(m), `${e.id} : ${m}`);
}
const lettres = Object.fromEntries(EXPRES.map((e) => [e.id, mot(e.s, e.de, e.consigne!.mot)]));
// (l'ordre voyelle / chadda varie d'un texte à l'autre : on cherche la lettre et ses signes sans regarder l'ordre)
const porte = (id: string, l: string, signe: string) => assert.match(lettres[id], new RegExp(`${l}[\\u064B-\\u0652]*${signe}`), `${id} : ${lettres[id]}`);
porte('f-voyelle', 'ق', '\u064F'); porte('f-chadda', 'ف', '\u0651'); porte('f-ghunna', 'ن', '\u0651'); porte('f-qalqala', 'د', '');
assert.match(lettres['f-madd'], /\u0653|\u0622/); assert.ok(lettres['f-qalqala'].includes('قَدْ'));
// débutant : pas de long passage ; sans accord, ou en Warsh : aucune faute exprès
const d = etapes({ niveau: 'debutant', riwaya: 'hafs', expres: true });
assert.ok(d.every((e) => !e.long)); assert.equal(d.length, LECTURES.filter((e) => !e.long).length + EXPRES.length);
assert.ok(etapes({ niveau: 'avance', riwaya: 'hafs', expres: false }).every((e) => !e.consigne));
assert.ok(etapes({ niveau: 'avance', riwaya: 'warsh', expres: true }).every((e) => !e.consigne));
// en Warsh, le passage affiché couvre tout le passage Hafs : même nombre de mots, à la basmala et aux versets voisins près
(globalThis as any).require = createRequire(new URL('../src/donnees/warsh.ts', import.meta.url));
const { passageWarsh, versetsHafsDe } = await import('../src/donnees/warsh.ts');
const warsh: typeof coran = JSON.parse(readFileSync(new URL('../assets/coran/warsh.coran', import.meta.url), 'utf8'));
const compte = (c: typeof coran, s: number, de: number, a: number) => c.filter((x) => x.s === s && x.v >= de && x.v <= a).reduce((n, x) => n + x.t.length, 0);
assert.deepEqual(passageWarsh(1, 1, 7), { de: 1, a: 7 });
for (const e of LECTURES) {
  const p = passageWarsh(e.s, e.de, e.a);
  const h = [...new Set(Array.from({ length: p.a - p.de + 1 }, (_, i) => versetsHafsDe(e.s, p.de + i)).flat())];   // versets Hafs vraiment couverts
  const nh = compte(coran, e.s, Math.min(...h), Math.max(...h)), nw = compte(warsh, e.s, p.de, p.a);
  assert.ok(h.includes(e.a) && (h.includes(e.de) || e.s === 1), `${e.id} : ${h}`);
  assert.ok(Math.abs(nh - nw) <= 1, `${e.id} : ${nh} mots en Hafs, ${nw} en Warsh (${p.de}-${p.a})`);
}
// contrôle du son
const son = (s: number, a: number) => Float32Array.from({ length: s * 16000 }, (_, i) => Math.max(-1, Math.min(1, a * Math.sin(i / 9))));
assert.equal(controler(son(1, 0.3)).defaut, 'court'); assert.equal(controler(son(4, 0.01)).defaut, 'faible');
assert.equal(controler(son(4, 3)).defaut, 'sature'); assert.equal(controler(son(4, 0.4)).defaut, null); assert.equal(controler(new Float32Array(0)).defaut, 'court');
console.log(`aider ok (${LECTURES.length} lectures, ${EXPRES.length} consignes ; débutant : ${d.length} étapes)`);
