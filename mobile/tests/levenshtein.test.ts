import { readFileSync } from 'node:fs';
import { distance, opcodes } from '../src/moteur/levenshtein.ts';
const cas = JSON.parse(readFileSync(new URL('./donnees/levenshtein.json', import.meta.url), 'utf8'));
let okD = 0, okO = 0; const faux: any[] = [];
for (const [a, b, d, ops] of cas) {
  if (distance(a, b) === d) okD++;
  const o = opcodes(a, b);
  if (JSON.stringify(o) === JSON.stringify(ops)) okO++; else if (faux.length < 3) faux.push({ a, b, py: ops, ts: o });
}
console.log(`distance ${okD}/${cas.length}, opcodes ${okO}/${cas.length}`);
for (const f of faux) console.log(JSON.stringify(f));
