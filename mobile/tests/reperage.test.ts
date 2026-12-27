// Trouver où l'on récite : la basmala, les débuts de sourates, les textes qui reviennent, et le temps de calcul.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Coran } from '../src/moteur/coran.ts';
import { sourate, type MotSourate } from '../src/moteur/direct.ts';
import { distance, Patron } from '../src/moteur/levenshtein.ts';
import { debutsSourates, motsBasmala } from '../src/moteur/priere.ts';
import { indexer } from '../src/moteur/recherche.ts';
import { apresPreambule, preambule, reperer } from '../src/moteur/reperage.ts';

const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const mots: MotSourate[] = [];
for (let n = 1; n <= 114; n++) mots.push(...sourate(coran, n));
const ds = debutsSourates(mots), debuts = new Set(ds.slice(1, 115)), ix = indexer(mots);
debuts.add(motsBasmala(mots.slice(0, ds[2])));
const place = (s: number, v: number) => mots.findIndex((m) => m.mot.verset.s === s && m.v === v);
/** ce que le modèle écrit pour des mots récités d'un trait */
const dire = (s: number, v: number, n: number) => { const a = place(s, v); return mots.slice(a, a + n).map((m, i) => (n === 1 ? m.ph : i === 0 ? m.debut : i === n - 1 ? m.fin : m.milieu)).join(''); };
const ou = (l: ReturnType<typeof reperer>) => l && !l.rivaux ? `${mots[l.a].mot.verset.s}:${mots[l.a].v}` : l ? 'ambigu' : null;
const TAAWWUDH = 'ءَعُۥۥذُبِللَااهِمِنَششَيطَاانِررَجِۦۦم', BASMALA = dire(1, 1, 4);

// Patron = la distance d'édition habituelle, sur des préfixes de plus en plus longs (blocs de 32 sons compris)
const naif = (a: string, b: string) => { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
for (const [s, v, n] of [[2, 255, 3], [2, 255, 12], [18, 1, 25], [2, 282, 40]]) {
  const q = dire(s, v, n), autre = dire(3, 7, n), patron = new Patron(q);
  let cumul = '';
  for (const bout of autre.match(/.{1,17}/gu)!) { cumul += bout; assert.equal(patron.ajouter(bout), naif(cumul, q)); }
  assert.equal(distance(q, autre), naif(q, autre));
}

// « a‘oudhou… bismillah… » ne dit pas où l'on est ; ce qui suit, si
assert.equal(preambule(BASMALA).enCours, true);
assert.equal(preambule(TAAWWUDH + BASMALA).reste, '');
assert.equal(preambule('بِسمِللَااهِمَجرࡲۦۦهَاا').trouve, false);          // 11:41
assert.equal(preambule('ءَعُۥۥذُبِللَااهِءَنءَكُۥۥنَمِنَلجَااهِلِۦۦن').enCours, false);   // 2:67
const nas = dire(114, 1, 4), x = BASMALA + nas;
assert.equal(apresPreambule({ entendu: x, probs: [...x].map(() => 1), temps: [...x, ''].map((_, i) => i) })!.entendu, nas);
const o = { ici: ds[18], debuts };
assert.equal(ou(reperer(ix, x, o)), '114:1');                              // basmala et An-Nas d'un souffle, Al-Kahf affichée
assert.equal(ou(reperer(ix, TAAWWUDH + BASMALA + dire(110, 1, 5), o)), '110:1');
assert.equal(ou(reperer(ix, BASMALA + dire(1, 2, 4), o)), '1:1');
// un texte qui revient ailleurs : le début de sourate d'abord, sinon on attend la suite
assert.equal(ou(reperer(ix, dire(1, 2, 4), o)), '1:2');                    // aussi en 10:10, 39:75…
assert.equal(ou(reperer(ix, dire(26, 109, 6), o)), 'ambigu');
assert.equal(ou(reperer(ix, dire(2, 148, 5), { ...o, attente: dire(2, 147, 7) })), '2:147');
// souffle pas fini : « qala la takh… » est en 28:25 et en 50:28
const coupe = dire(50, 28, 3).slice(0, -7);
assert.notEqual(ou(reperer(ix, coupe, { ...o, enRoute: true })), '28:25');
assert.equal(ou(reperer(ix, dire(50, 28, 5), { ...o, enRoute: true })), '50:28');

// un souffle de 40 mots prenait 17 s dans Hermes ; ici, node : on garde une large marge
const long = dire(18, 1, 40), t0 = performance.now();
for (let i = 0; i < 10; i++) reperer(ix, long, o);
const ms = (performance.now() - t0) / 10;
assert.ok(ms < 150, `recherche trop lente : ${ms.toFixed(0)} ms`);
console.log(`repérage ok (40 mots en ${ms.toFixed(0)} ms)`);
