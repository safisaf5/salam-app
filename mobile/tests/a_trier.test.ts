// Versets réussis mis de côté : ce qui s'efface tout seul, et ce qui attend.
import assert from 'node:assert/strict';
import { aOublier, JOURS_A_TRIER, type EnAttente } from '../src/lib/entretien.ts';
const J = 86400000, t = 1_800_000_000_000;
const prise = (id: string, s: number, v: number, age: number, duree = 10, riwaya = 'hafs'): EnAttente => ({ id, riwaya, s, v, niveau: 5, quand: t - age, duree });
assert.equal(JOURS_A_TRIER, 7);
// plus de 7 jours : effacé ; pile 7 jours : encore là
assert.deepEqual(aOublier([prise('vieux', 1, 1, 7 * J + 1), prise('juste', 1, 2, 7 * J), prise('neuf', 1, 3, 0)], t), ['vieux']);
// quatre prises du même verset : la plus ancienne s'en va ; la même en Warsh compte à part
assert.deepEqual(aOublier([1, 2, 3, 4].map((k) => prise(`p${k}`, 2, 255, k * 1000)).concat(prise('w', 2, 255, 9000, 10, 'warsh')), t), ['p4']);
// trop de son : les plus anciennes d'abord, sans dépasser 100 minutes
const long = Array.from({ length: 130 }, (_, k) => prise(`l${k}`, 2, k + 1, k * 1000, 60));
assert.deepEqual(aOublier(long, t), Array.from({ length: 30 }, (_, k) => `l${100 + k}`));
assert.deepEqual(aOublier([], t), []);
console.log('à trier ok');
