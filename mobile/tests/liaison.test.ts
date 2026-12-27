// Trois règles qui signalaient des récitations justes, ou cachaient de vraies fautes (eval/resultats/qalqala-et-lettres.md) :
// deux versets enchaînés sans pause, la qalqala oubliée au dernier mot, un souffle coupé dans une lettre doublée.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { analyser } from '../src/moteur/analyse.ts';
import { attendu, Coran, type Mot, type Verset } from '../src/moteur/coran.ts';
import { corriger, sourate } from '../src/moteur/direct.ts';
const lire = (r: string): Verset[] => JSON.parse(readFileSync(new URL(`../assets/coran/${r}.coran`, import.meta.url), 'utf8'));
const hafs = new Coran(lire('hafs')), warsh = new Coran(lire('warsh').map((v) => ({ ...v, r: 'warsh' as const })));

const dire = (mots: Mot[], entendu: string, o: { p?: number; fin?: boolean; apres?: Mot } = {}) =>
  analyser({ entendu, probs: [...entendu].map(() => o.p ?? 1), temps: [] }, { mots, finDeVerset: o.fin ?? true, apres: o.apres, niveau: 5, duree: 5 })
    .mots.filter((x) => !x.ok).map((x) => `${x.index}:${x.regles.join(',')}`);

// ---------- deux versets d'un seul souffle : liés ou séparés par une pause, les deux sont justes ----------
for (const [c, s, v, lie] of [[hafs, 112, 1, 'ءَحَدُنِللَااهُصصَمَدڇ'], [hafs, 90, 8, 'عَينَينِوَلِسَاانَوووَشَفَتَييين'], [hafs, 50, 37, 'شَهِۦۦدُوووَلَقَدڇ'],
  [warsh, 112, 1, 'ءَحَدُنِللَااهُصصَمَدڇ']] as const) {
  const mots = [...c.mots(s, v), ...c.mots(s, v + 1)], n = c.mots(s, v).length;
  const enchaine = attendu(mots, new Set([n])).phonemes, pause = attendu(mots).phonemes;
  assert.ok(enchaine.includes(lie), `${s}:${v} ${enchaine}`);
  assert.notEqual(enchaine, pause);
  assert.deepEqual(dire(mots, enchaine), [], `${s}:${v} enchaîné`);
  assert.deepEqual(dire(mots, pause), [], `${s}:${v} avec pause`);
  // une vraie faute reste signalée dans un passage enchaîné
  assert.equal(dire(mots, enchaine.replace(/حَدُ|شَهِ|لِسَ/, (x) => x.replace(/[حشل]/, 'ك'))).length, 1, `${s}:${v} lettre fausse`);
}

// à peine arrêté entre deux versets, le rebond s'écrit souvent comme une voyelle ; sans rebond ni voyelle, la qalqala manque
for (const [s, v, dit2, faute] of [[90, 7, 'ءَحَدُ', 0], [90, 7, 'ءَحَدڇ', 0], [90, 7, 'ءَحَد', 1], [85, 1, 'برُۥۥجِ', 0], [85, 1, 'برُۥۥۥۥج', 1], [85, 1, 'برُۥۥج', 1]] as const) {
  const mots = [...hafs.mots(s, v), ...hafs.mots(s, v + 1)], n = hafs.mots(s, v).length, p = attendu(mots), [a, z] = p.spans[n - 1];
  const debutMot = p.phonemes.slice(a, z).startsWith('لبُ') ? 'لبُ' + dit2.slice(1) : dit2;
  const f = dire(mots, p.phonemes.slice(0, a) + debutMot + p.phonemes.slice(z));
  assert.equal(f.length === 1 && f[0].startsWith(`${n}:qalqalah`), !!faute, `${s}:${v} ${dit2} ${f}`);
  if (!faute) assert.deepEqual(f, [], `${s}:${v} ${dit2}`);
}

// ---------- qalqala oubliée au dernier mot du verset : 0,5 de certitude suffit en Hafs ----------
const falaq = hafs.mots(113, 1), dit = attendu(falaq).phonemes;
assert.ok(dit.endsWith('فَلَقڇ'));
assert.deepEqual(dire(falaq, dit.slice(0, -1), { p: 0.5 }), ['4:qalqalah']);
assert.deepEqual(dire(falaq, dit.slice(0, -1), { p: 0.1 }), []);
assert.deepEqual(dire(falaq, dit, { p: 0.5 }), []);
assert.deepEqual(dire(falaq, dit.replace('فَلَقڇ', 'فَنَقڇ'), { p: 0.6 }), []);          // une lettre demande toujours 0,95
const falaqW = warsh.mots(113, 1), ditW = attendu(falaqW).phonemes;
assert.deepEqual(dire(falaqW, ditW.slice(0, -1), { p: 0.5 }), []);                          // Warsh : seuil inchangé
assert.equal(dire(falaqW, ditW.slice(0, -1), { p: 0.99 }).length, 1);

// ---------- souffle coupé dans « حَتَّىٰ » (97:5) : « سَلَٰمٌ هِىَ حَت | تَّىٰ مَطْلَعِ ٱلْفَجْرِ » ----------
const m = hafs.mots(97, 5), debut = attendu(m.slice(0, 3)).phonemes, lie = debut.slice(0, debut.indexOf('حَتتَ'));
assert.deepEqual(dire(m.slice(0, 2), lie + 'حَت', { fin: false, apres: m[2] }), []);
assert.notDeepEqual(dire(m.slice(0, 2), lie + 'حَت', { fin: false }), []);
assert.deepEqual(dire(m.slice(2), attendu(m.slice(2)).phonemes.replace('حَتتَ', 'تَ')), []);
// la chadda oubliée au milieu du souffle reste une faute
assert.deepEqual(dire(m, attendu(m).phonemes.replace('حَتتَ', 'حَتَ')), ['3:shadda']);

// ---------- dernier mot à moitié dit : jugé en fin de verset (5:109, un élève de qdat), laissé au souffle suivant ailleurs ----------
const maida = sourate(hafs, 5), place = (v: number, i: number) => maida.findIndex((w) => w.v === v && w.i === i);
const eleve = 'قَاالُۥۥلَااعِلمَلَنَااءِننننَكَءَںںںتَعَللَاامُلغُيُۥۥ';
const r = corriger(maida, place(109, 8), { entendu: eleve, probs: [...eleve].map(() => 0.6), temps: [...eleve, ''].map((_, k) => k / 10) }, 7, 5);
assert.ok(r.reconnu);
assert.deepEqual([r.mots[r.mots.length - 1].mot, r.mots[r.mots.length - 1].regles.includes('qalqalah')], [15, true]);
// un élève qui ne tient ni madd ni ghunna (109:4) est suivi jusqu'au bout du verset
const kafirun = sourate(hafs, 109), sec = 'وَلَاءَنَااعَبِدُمَعبَتُم';
const k4 = corriger(kafirun, kafirun.findIndex((w) => w.v === 4), { entendu: sec, probs: [...sec].map(() => 1), temps: [...sec, ''].map((_, k) => k / 10) }, 3, 3);
assert.deepEqual(k4.reconnu && k4.mots.map((w) => `${w.verset}:${w.mot}`), ['4:1', '4:2', '4:3', '4:4', '4:5']);
const qadr = sourate(hafs, 97), p5 = qadr.findIndex((w) => w.v === 5), sl = lie + 'حَت';
const x = corriger(qadr, p5, { entendu: sl, probs: [...sl].map(() => 1), temps: [...sl, ''].map((_, k) => k / 10) }, 3, 5);
assert.ok(x.reconnu);
assert.deepEqual([x.mots.length, x.mots.filter((w) => !w.ok).length, x.suivant], [2, 0, p5 + 2]);

console.log('liaison ok (versets enchaînés, qalqala finale, souffle coupé, dernier mot à moitié dit)');
