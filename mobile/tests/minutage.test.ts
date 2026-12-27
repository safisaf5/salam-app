// L'imam dit un mot : le bon mot, en entier, ou tout le verset. Les entrées ont la forme de celles de quran.com pour les
// versets cités (quels mots sont minutés ensemble, sautés ou comptés autrement) ; les instants sont inventés.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { minutage, passage } from '../src/donnees/minutage.ts';
import { Coran } from '../src/moteur/coran.ts';

const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const nb = (s: number, v: number) => coran.verset(s, v).t.length;
/** une seconde par entrée, bout à bout */
const entrees = (...bornes: [number, number][]) => bornes.map(([de, a], i) => [de, a, i * 1000, i * 1000 + 990]);
const unParUn = (n: number) => Array.from({ length: n }, (_, k) => [k, k + 1] as [number, number]);

// un mot seul : son entrée, avec un peu de marge, et rien du mot suivant au-delà
const quatre = minutage(entrees(...unParUn(4)), 4);
assert.deepEqual(quatre, [[0, 0.99], [1, 1.99], [2, 2.99], [3, 3.99]]);
assert.deepEqual(passage(quatre, 1, 1), { debut: 0.92, fin: 1.99 + 0.12 });
assert.deepEqual(passage(quatre, 0, 0), { debut: 0, fin: 0.99 + 0.12 });
assert.deepEqual(passage(quatre, 0, 2), { debut: 0, fin: 2.99 + 0.12 });

// 1. une entrée pour deux mots (2:20 par Al-Afasy : le 6e et le 7e) : chacun des deux les fait entendre ensemble
{
  const n = nb(2, 20), m = minutage(entrees(...unParUn(5), [5, 7], ...unParUn(n).slice(7)), n);
  assert.equal(m.length, n);
  assert.deepEqual(m[5], m[6]);
  assert.deepEqual(passage(m, 5, 5), { debut: 4.92, fin: 5.99 + 0.12 });
  assert.deepEqual(passage(m, 6, 6), passage(m, 5, 5));
  assert.deepEqual(passage(m, 7, 7), { debut: 5.92, fin: 6.99 + 0.12 });   // le mot d'après n'est pas décalé
}

// 2. les entrées ne couvrent pas exactement les mots, dans l'ordre : pas de minutage, donc tout le verset
for (const [s, v] of [[2, 181], [8, 6], [13, 37]]) {
  const t = coran.verset(s, v).t, k = t.indexOf('بَعْدَ');
  assert.equal(t[k + 1], 'مَا', `${s}:${v} : « بَعْدَ مَا » compte pour deux mots dans Salam`);
  assert.deepEqual(minutage(entrees(...unParUn(t.length - 1)), t.length), [], `${s}:${v} : quran.com en compte un seul`);
}
assert.equal(nb(10, 1), 5);
assert.deepEqual(minutage(entrees([0, 1], [2, 3], [4, 5], [5, 6]), nb(10, 1)), []);          // 10:1 par Al-Afasy : mots sautés, un de trop
assert.deepEqual(minutage(entrees(...unParUn(5)), 4), []);                                   // un mot de trop
assert.deepEqual(minutage(entrees(...unParUn(4)).slice(1), 4), []);                          // le premier manque
assert.deepEqual(minutage([[0, 1, 900, 1200], [1, 2, 100, 800]], 2), []);                    // le temps recule
assert.deepEqual(minutage([[0, 1, 0, 500], [0, 2, 500, 900]], 2), []);                       // un mot compté deux fois
for (const x of [undefined, null, [], 'x', [[0, 1, 0]], ['x']]) assert.deepEqual(minutage(x, 1), []);
assert.deepEqual(minutage(entrees(...unParUn(4)), 0), []);                                   // nombre de mots inconnu
assert.equal(passage([], 0, 0), null);
assert.equal(passage([], 0, -1), null);                                                      // « avec les mots autour » sans minutage
assert.equal(passage(quatre, 4, 4), null);

// 3. le dernier mot va jusqu'au bout du fichier, seul, dans son contexte, ou minuté avec celui d'avant
assert.deepEqual(passage(quatre, 3, 3), { debut: 2.92, fin: null });
assert.deepEqual(passage(quatre, 1, 3), { debut: 0.92, fin: null });
const ensemble = minutage(entrees([0, 1], [1, 3]), 3);
assert.deepEqual([passage(ensemble, 1, 1), passage(ensemble, 2, 2)], [{ debut: 0.92, fin: null }, { debut: 0.92, fin: null }]);

// un mot minuté trop court pour être entendu, ou à l'envers : ses voisins jouent aussi
const court = minutage([[0, 1, 0, 700], [1, 2, 710, 750], [2, 3, 760, 1500], [3, 4, 1510, 1500], [4, 5, 1600, 2400]], 5);
assert.deepEqual(passage(court, 1, 1), { debut: 0, fin: 1.5 + 0.12 });
assert.deepEqual(passage(court, 3, 3), { debut: 0.76 - 0.08, fin: null });

// certains récitants ont leurs nombres en texte
assert.deepEqual(minutage([['0', '1', '380', '730']], 1), [[0.38, 0.73]]);
console.log('minutage ok');
