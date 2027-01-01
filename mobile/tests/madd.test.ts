// Les madd sont dans les données des deux lectures, les textes des niveaux les annoncent, et le moteur s'en sert.
// Le Coran phonétique a été livré sans eux jusqu'à la 1.2.0 (calculé avec quran-transcript 0.7, qui ne les donne plus).
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { analyser } from '../src/moteur/analyse.ts';
import { attendu, Coran, type Verset } from '../src/moteur/coran.ts';
import { NIVEAUX, type Niveau } from '../src/moteur/niveaux.ts';
const lire = (r: string): Verset[] => JSON.parse(readFileSync(new URL(`../assets/coran/${r}.coran`, import.meta.url), 'utf8'));
const hafs = new Coran(lire('hafs')), warsh = new Coran(lire('warsh').map((v) => ({ ...v, r: 'warsh' as const })));

const compte = (c: Coran) => {
  const n: Record<string, number> = {};
  for (const v of c.versets) for (const p of v.p) for (const u of p.m[1]) if (u[2] === 0) n[u[5]] = (n[u[5]] ?? 0) + 1;
  return n;
};
const h = compte(hafs), w = compte(warsh);
for (const [nom, n] of [['Hafs', h], ['Warsh', w]] as const) {
  for (const [regle, min] of [['NormalMaddRule', 39000], ['MonfaselMaddRule', 3000], ['MottaselMaddRule', 1900], ['AaredMaddRule', 4500], ['LazemMaddRule', 140]] as const) {
    assert.ok(n[regle] >= min, `${nom} : ${n[regle] ?? 0} ${regle}. Refaire les données avec quran-transcript < 0.7 (scripts/precalculer_coran.py)`);
  }
}
assert.ok(w.BadalMadd > 1500, 'Warsh : madd badal');
for (const n of NIVEAUX.filter((x) => x.n >= 4)) assert.ok(/madd/i.test(n.texte) && !/pas encore/.test(n.texte), `niveau ${n.n} : ${n.texte}`);

// une écoute choisie, sûre d'elle : ce que le moteur en dit
const dire = (c: Coran, s: number, v: number, entendu: string, niveau: Niveau) =>
  analyser({ entendu, probs: [...entendu].map(() => 1), temps: [] }, { mots: c.mots(s, v), finDeVerset: true, niveau, duree: 5 }).mots;
const fautes = (m: ReturnType<typeof dire>) => m.filter((x) => !x.ok).map((x) => `${x.index}:${x.regles.join(',')}`);
const sons = (c: Coran, s: number, v: number) => attendu(c.mots(s, v)).phonemes;

// 110:1, « إِذَا جَآءَ نَصْرُ ٱللَّهِ » : le madd muttasil du 2e mot
const juste = sons(hafs, 110, 1);
assert.ok(juste.includes('جَااااءَ'));
assert.deepEqual(fautes(dire(hafs, 110, 1, juste, 5)), []);
const court = juste.replace('جَااااءَ', 'جَااءَ'), oublie = juste.replace('جَااااءَ', 'جَءَ');
assert.deepEqual(fautes(dire(hafs, 110, 1, court, 5)), ['2:MottaselMaddRule']);
assert.deepEqual(fautes(dire(hafs, 110, 1, court, 4)), []);                    // trop court : un conseil au niveau Tajwid
assert.equal(dire(hafs, 110, 1, court, 4)[1].conseils.length, 1);
assert.deepEqual(fautes(dire(hafs, 110, 1, oublie, 4)), ['2:MottaselMaddRule']);  // oublié : une faute dès ce niveau
assert.deepEqual(fautes(dire(hafs, 110, 1, oublie, 3)), []);

// au niveau 1, un madd ne fait pas douter du mot : lettres mal entendues (peu sûres, donc tues) et allongement manquant
const flou = sons(hafs, 1, 2).replace(/عَاالَ/, 'بَفَ');
assert.notEqual(flou, sons(hafs, 1, 2));
const doute = (niveau: Niveau) => analyser({ entendu: flou, probs: [...flou].map(() => 0.3), temps: [] }, { mots: hafs.mots(1, 2), finDeVerset: false, niveau, duree: 5 }).mots;
assert.deepEqual(fautes(doute(5)), ['4:NormalMaddRule']);
assert.deepEqual(fautes(doute(4)), []);                                        // madd naturel oublié : un conseil au niveau Tajwid
assert.equal(doute(4)[3].conseils.length, 1);
assert.deepEqual(fautes(doute(1)), []);

// « garde la même longueur à chaque fois » : la durée doit confirmer ce que le modèle écrit, et c'est le madd court qui est à reprendre
const pas = (entendu: string, durees: number[]) => {            // 0,1 s par son ; le k-ième « ا » long de 2:4 dure durees[k]
  const temps: number[] = []; let t = 0, k = 0;
  for (let i = 0; i < entendu.length; i++) {
    temps.push(t);
    const suite = entendu.slice(i).match(/^ا+(?=ء)/)?.[0].length ?? 0;
    if (suite && entendu[i - 1] !== 'ا') { for (let x = 1; x < suite; x++) temps.push((t += durees[k] / suite)); t += durees[k++] / suite; i += suite - 1; } else t += 0.1;
  }
  return [...temps, t];
};
const v24 = sons(hafs, 2, 4), inegal = v24.replace('مَااااءُ', 'مَااءُ');       // munfasil : 2 temps, puis 4 ; chacun est permis seul
const regulier = (entendu: string, durees: number[]) => fautes(analyser({ entendu, probs: [...entendu].map(() => 1), temps: pas(entendu, durees) },
  { mots: hafs.mots(2, 4), finDeVerset: true, niveau: 5, duree: 9 }).mots);
assert.deepEqual(regulier(v24, [0.8, 0.8]), []);
assert.deepEqual(regulier(inegal, [0.72, 0.78]), []);                                  // aussi long que l'autre : mal compté par le modèle
assert.deepEqual(regulier(inegal, [0.3, 0.9]), ['3:MonfaselMaddRule:uneven']);
// 54:4, deux muttasil : le second raccourci est signalé, pas le premier, qui est juste
assert.deepEqual(fautes(dire(hafs, 54, 4, sons(hafs, 54, 4).replace('بَااااءِ', 'بَااءِ'), 5)), ['4:MottaselMaddRule']);

// Warsh tient ce madd 6 temps, mais le modèle n'en écrit que 4 : 4 passe, 2 est trop court
const jaa = sons(warsh, 110, 1).match(/جَا+ءَ/)![0];
for (const [n, attendues] of [[4, []], [6, []], [2, ['2:MottaselMaddRule']]] as const) {
  assert.deepEqual(fautes(dire(warsh, 110, 1, sons(warsh, 110, 1).replace(jaa, `جَ${'ا'.repeat(n)}ءَ`), 5)), attendues, `Warsh, ${n} temps`);
}

// « مِنۢ » (2:27, 5e mot) devant un ب : le noun devient un mim caché ; si l'on s'arrête dessus, on dit « min »
assert.ok(attendu(hafs.mots(2, 27, 3, 6)).phonemes.includes('مِ۾'));
for (const de of [3, 4]) assert.ok(attendu(hafs.mots(2, 27, de, 5)).phonemes.endsWith('مِن'));

// naql, 114:1 « قُلَ اَعُوذُ » : la hamza n'est pas attendue, sauf après une reprise de souffle ; prononcée, elle ne compte pas
const naql = sons(warsh, 114, 1);
assert.ok(naql.startsWith('قُلَعُۥۥذُ'), naql);
assert.ok(attendu(warsh.mots(114, 1, 1)).phonemes.startsWith('ءَعُۥۥذُ'));
assert.deepEqual(fautes(dire(warsh, 114, 1, naql, 5)), []);
assert.deepEqual(fautes(dire(warsh, 114, 1, naql.replace('قُلَعُ', 'قُلءَعُ'), 5)), []);
// une voyelle qui passe d'un mot à l'autre n'est écrite qu'une fois, où que le souffle commence
for (const c of [hafs, warsh]) for (const v of c.versets) for (const k of [0, 1, 2]) {
  if (k < v.t.length) assert.doesNotMatch(attendu(c.mots(v.s, v.v, k)).phonemes, /[\u064E-\u0650]{2}/, `${v.r ?? 'hafs'} ${v.s}:${v.v}, mot ${k + 1}`);
}
// Warsh : la 2e de deux hamzas devient un ya ou un waw ; la hamza est dite après une reprise de souffle, et tolérée sinon
for (const [s, v, mot, lie, repris] of [[21, 98, 3, 'ءِيَاالِه', 'ءَاالِه'], [26, 3, 6, 'ءِيَاايَ', 'ءَاايَ'], [7, 99, 11, 'ءُوَصَب', 'ءَصَب']] as const) {
  const ph = sons(warsh, s, v);
  assert.ok(ph.includes(lie), `${s}:${v}`);
  assert.ok(attendu(warsh.mots(s, v, mot)).phonemes.startsWith(repris), `${s}:${v}, reprise`);
  assert.deepEqual(fautes(dire(warsh, s, v, ph, 5)), []);
}
assert.deepEqual(fautes(dire(warsh, 7, 99, sons(warsh, 7, 99).replace('ءُوَصَب', 'ءُءَصَب'), 5)), []);
for (const dit of ['ءِيَاااايَ', 'ءَِاايَ', 'ءِءَاايَ']) {                             // badal de 4 temps ; ce que v14 écrit
  assert.deepEqual(fautes(dire(warsh, 26, 3, sons(warsh, 26, 3).replace('ءِيَاايَ', dit), 5)), [], dit);
}
assert.ok(sons(warsh, 27, 37).includes('ءَااتَاانِيَللَااه'));                  // « ءَاتَىٰنِيَ ٱللَّهُ » ; à l'arrêt, le ya tombe
assert.ok(attendu(warsh.mots(27, 37, 6, 8)).phonemes.endsWith('ءَااتَاااان'));

// Warsh, « allâtî » (« celles qui ») : le Complexe l'écrit comme « allatî » (« celle qui »), sans signe pour son « â » long. Dix mots,
// dans toutes leurs formes ; les 68 autres restent courts
const celles = ['4:15:1', '4:23:13', '4:23:21', '4:23:26', '4:34:22', '4:126:16', '12:50:16', '24:58:4', '33:50:7', '33:50:25'];
const longs: string[] = [], courts: string[] = [];
for (const v of warsh.versets) for (const [k, p] of v.p.entries()) {
  if (!/لتِے\u0653?$/.test(v.t[k])) continue;
  const formes = Object.values(p), long = formes.filter(([ph]) => ph.includes('للَااتِ'));
  assert.ok(long.length === 0 || long.length === formes.length, `${v.s}:${v.v}:${k + 1} : une forme oubliée`);
  for (const [ph, us] of long) assert.ok(us.some((u) => u[5] === 'NormalMaddRule' && u[6] === 'ا' && ph.slice(u[0], u[1]) === 'اا'), `${v.s}:${v.v} : madd naturel`);
  (long.length ? longs : courts).push(`${v.s}:${v.v}:${k + 1}`);
}
assert.deepEqual(longs, celles);
assert.equal(courts.length, 68);
// v14 a appris ces mots avec un « a » court : les deux longueurs passent, à tous les niveaux et sans conseil. Une autre faute reste vue
const quatre15 = sons(warsh, 4, 15);
assert.ok(quatre15.startsWith('وَللَااتِۦۦيَا'), quatre15);
for (const dit of ['للَااتِ', 'للَاتِ', 'للَتِ']) for (const niveau of [4, 5] as const) {
  const m = dire(warsh, 4, 15, quatre15.replace('للَااتِ', dit), niveau);
  assert.deepEqual([fautes(m), m[0].conseils], [[], []], `${dit}, niveau ${niveau}`);
}
assert.deepEqual(fautes(dire(warsh, 4, 15, quatre15.replace('للَااتِ', 'للَاافِ'), 5)), ['1:letter']);
assert.deepEqual(fautes(dire(hafs, 4, 15, sons(hafs, 4, 15).replace('للَااتِ', 'للَتِ'), 5)), ['1:NormalMaddRule']);   // Hafs : le modèle l'entend bien

// 17:7, « لِيَسُـُٔواْ » : « li-yasû'û », avec un « û » long avant la hamza, que le texte du Complexe n'écrit pas
const dix7 = sons(warsh, 17, 7), yasu = 'لِيَسُۥۥۥۥۥۥءُۥۥ';
assert.ok(dix7.includes(yasu), dix7);
for (const [n, attendues] of [[6, []], [5, []], [2, ['12:MottaselMaddRule']], [0, ['12:MottaselMaddRule']]] as const) {
  assert.deepEqual(fautes(dire(warsh, 17, 7, dix7.replace(yasu, `لِيَسُ${'ۥ'.repeat(n)}ءُۥۥ`), 5)), attendues, `17:7, ${n} temps`);
}
// un souffle avec deux madd naturels seulement, dont un tenu parce que le récitant s'y arrête (« فَلَهَا ») : le tempo se prend sur
// l'autre, et un « û » de 2,6 s n'est pas trop court. Raccourci à 0,8 s, il l'est
for (const [duree, attendues] of [[2.6, []], [0.8, ['6:MottaselMaddRule']]] as const) {
  const entendu = attendu(warsh.mots(17, 7, 6, 13)).phonemes.replace(yasu, 'لِيَسُۥۥۥۥۥءُۥۥ');
  const temps: number[] = []; let t = 0;
  const longs2 = new Map([['هَاا', 1.16], ['ذَاا', 0.4], ['جَااااااء', 2.7], ['سُۥۥۥۥۥء', duree]]);
  for (let i = 0; i < entendu.length;) {
    const x = [...longs2].find(([k]) => entendu.startsWith(k, i)), n = x ? x[0].replace(/ء$/, '').length : 1;
    for (let k = 0; k < n; k++) { temps.push(t); t += x && k ? x[1] / (n - 1) : 0.1; }
    i += n;
  }
  const m = analyser({ entendu, probs: [...entendu].map(() => 1), temps: [...temps, t] }, { mots: warsh.mots(17, 7, 6, 13), finDeVerset: false, niveau: 5, duree: t }).mots;
  assert.deepEqual(fautes(m), attendues, `17:7, « û » de ${duree} s`);
}
// 29:1, « أَلَٓمِّٓ اَحَسِبَ » : enchaîné, le « mîm » prend la voyelle de la hamza ; après un souffle, la hamza se dit
const vingt9 = sons(warsh, 29, 1);
assert.ok(vingt9.startsWith('ءَلِفلَااااااممممِۦۦۦۦۦۦمَحَسِبَ'), vingt9);
assert.ok(attendu(warsh.mots(29, 1, 1)).phonemes.startsWith('ءَحَسِبَ'));
assert.equal(attendu(warsh.mots(29, 1, 1, 2)).phonemes, 'ءَحَسِبڇ');
for (const dit of [vingt9, vingt9.replace('مَحَسِبَ', 'مءَحَسِبَ')]) assert.deepEqual(fautes(dire(warsh, 29, 1, dit, 5)), []);
assert.deepEqual(fautes(dire(warsh, 29, 1, vingt9.replace('مَحَسِبَ', 'مَحَسِنَ'), 5)), ['2:letter']);

// sourate 42 : « حم عسق » fait deux versets en Hafs, un seul en Warsh, où le 2e commence par « لَهُۥ »
const qui42 = sons(warsh, 42, 1);
assert.ok(qui42.startsWith('حَاامِۦۦۦۦۦۦمعَيييييںںںسِۦۦۦۦۦۦںںںقَااااااف'), qui42);
assert.ok(sons(warsh, 42, 2).startsWith('لَهُۥۥمَاا'), sons(warsh, 42, 2));
assert.deepEqual(fautes(dire(warsh, 42, 2, sons(warsh, 42, 2), 5)), []);
assert.deepEqual(fautes(dire(warsh, 42, 2, sons(warsh, 42, 2).replace('لَهُۥۥ', 'لَهُ'), 5)), ['1:NormalMaddRule']);

// « سِيٓءَ » (11:76, 29:33) et « سِيٓـَٔتْ » (67:28) : v14 les a appris sans voyelle, et c'est ainsi qu'il écrit une lecture juste
for (const [s, v, son] of [[11, 76, 'سيءَبِهِم'], [29, 33, 'سيءَبِهِم'], [67, 28, 'سيءَتوُجُۥۥهُ']] as const) {
  assert.ok(sons(warsh, s, v).includes(son), `${s}:${v}`);
  assert.deepEqual(fautes(dire(warsh, s, v, sons(warsh, s, v), 5)), []);
}
// aucun son attendu ne garde un signe de madd : ce serait un mot que le phonétiseur n'a pas su lire, donc toujours signalé
for (const c of [hafs, warsh]) for (const v of c.versets) for (const p of v.p) for (const [ph] of Object.values(p)) assert.ok(!ph.includes('\u0653'), `${v.r ?? 'hafs'} ${v.s}:${v.v}`);

const total = (n: Record<string, number>) => Object.values(n).reduce((a, b) => a + b, 0);
console.log(`madd ok (Hafs ${total(h)}, Warsh ${total(w)} ; naql ok)`);
