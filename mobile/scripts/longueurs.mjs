// Longueur de chaque verset à l'oreille : le nombre de sons de sa phonétique, un madd de 4 temps en comptant 4. Sert à estimer
// la taille d'un MP3 avant de le télécharger (src/lib/horsligne.ts). Usage : node scripts/longueurs.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const lire = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const S = Array.from({ length: 114 }, () => []);
for (const x of lire('../assets/coran/hafs.coran')) S[x.s - 1][x.v - 1] = x.p.reduce((a, p) => a + p.m[0].length, 0);
lire('../src/donnees/sourates.json').forEach((s, i) => { if (S[i].length !== s.versets || S[i].some((n) => !(n > 0))) throw new Error(`sourate ${s.n}`); });
writeFileSync(new URL('../src/donnees/longueurs.json', import.meta.url), `[\n${S.map((v) => JSON.stringify(v)).join(',\n')}\n]\n`);
