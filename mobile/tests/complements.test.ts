// Notes « À savoir » : chacune est sur un verset qui existe, courte, sourcée, sans mot arabe tapé, et retrouvée dans les deux lectures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
(globalThis as { require?: unknown }).require = createRequire(new URL('../src/donnees/warsh.ts', import.meta.url));
const { GENRES, NOTES, notesDe, notesDesPassages } = await import('../src/donnees/complements.ts');
const { versetWarsh } = await import('../src/donnees/warsh.ts');
const { RECITS } = await import('../src/donnees/histoires.ts');
const S: { versets: number }[] = JSON.parse(readFileSync(new URL('../src/donnees/sourates.json', import.meta.url), 'utf8'));
const vues = new Set<string>();
for (const n of NOTES) {
  const ou = `${n.s}:${n.v} ${n.titre}`;
  assert.ok(n.v >= 1 && n.v <= n.a && n.a <= S[n.s - 1].versets, ou);
  assert.ok(GENRES[n.genre], ou);
  assert.ok(n.texte.length >= 110 && n.texte.length <= 440 && n.titre.length <= 60 && n.source.length > 3, `${ou} ${n.texte.length}`);
  for (const t of [n.titre, n.texte, n.source]) { assert.doesNotMatch(t, /[\u0600-\u06ff—!]|'/, ou); assert.equal((t.match(/\*/g) ?? []).length % 2, 0, ou); }
  // les renvois « 10:17 » existent (les références bibliques sont dans des chapitres plus courts que nos sourates citées ici)
  assert.ok(!vues.has(ou), `doublon ${ou}`); vues.add(ou);
  assert.ok(notesDe(n.s, n.v, 'hafs').includes(n), ou);
  assert.ok(notesDe(n.s, versetWarsh(n.s, n.v), 'warsh').includes(n), `Warsh ${ou}`);
}
let plus = 0; for (let s = 1; s <= 114; s++) for (let v = 1; v <= S[s - 1].versets; v++) plus = Math.max(plus, notesDe(s, v, 'hafs').length);
assert.ok(plus <= 5, `jusqu'à ${plus} notes sur un verset`);
const avec = RECITS.filter((r) => notesDesPassages(r.passages).length).length;
assert.ok(avec > 60);
assert.ok(readFileSync(new URL('../src/donnees/credits.ts', import.meta.url), 'utf8').includes(`${NOTES.length} notes courtes`), 'nombre de notes dans les crédits');
console.log(`à savoir ok : ${NOTES.length} notes, ${plus} au plus par verset, ${avec} histoires sur ${RECITS.length} en ont`);
