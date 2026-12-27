// Les versets qui se ressemblent (mutashabihat), cherchés dans tout le Coran, lecture Hafs : src/donnees/semblables.json.
// Une paire entre si les deux versets ont au moins 70 % de leurs mots en commun et dans le même ordre, ou une suite d'au
// moins 7 mots identiques. Les refrains d'une même sourate n'y sont pas : l'app les compte elle-même.
//   node scripts/semblables.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const { lettres, sons } = await import('../src/moteur/memoriser.ts');
const V = JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8'));
const mots = V.map((v) => v.t.map(lettres)), oral = V.map((v) => v.t.map(sons).join(' '));
const index = new Map();
mots.forEach((m, i) => { for (const g of new Set(m.slice(0, -2).map((_, k) => m.slice(k, k + 3).join(' ')))) index.set(g, [...(index.get(g) ?? []), i]); });
const lcs = (a, b) => { let p = new Uint16Array(b.length + 1); for (const x of a) { const q = new Uint16Array(b.length + 1); for (let j = 0; j < b.length; j++) q[j + 1] = x === b[j] ? p[j] + 1 : Math.max(p[j + 1], q[j]); p = q; } return p[b.length]; };
const suite = (a, b) => { let p = new Uint16Array(b.length + 1), m = 0; for (const x of a) { const q = new Uint16Array(b.length + 1); for (let j = 0; j < b.length; j++) if (x === b[j]) m = Math.max(m, (q[j + 1] = p[j] + 1)); p = q; } return m; };
const paires = [];
for (let i = 0; i < V.length; i++) {
  const vus = new Set();
  for (let k = 0; k + 2 < mots[i].length; k++) for (const j of index.get(mots[i].slice(k, k + 3).join(' ')) ?? []) if (j > i) vus.add(j);
  for (const j of vus) {
    const a = mots[i], b = mots[j], commun = lcs(a, b), part = (2 * commun) / (a.length + b.length), s = suite(a, b), meme = oral[i] === oral[j];
    if (meme && V[i].s === V[j].s) continue;
    if (Math.min(a.length, b.length) >= 4 && (part >= 0.7 || s >= 7)) paires.push([V[i].s, V[i].v, V[j].s, V[j].v, Math.round(100 * Math.max(part, s >= 7 ? Math.min(0.99, s / Math.min(a.length, b.length)) : 0)), s]);
  }
}
paires.sort((x, y) => y[4] - x[4] || y[5] - x[5]);
// un verset très répandu (« ô vous qui croyez… ») ne garde que ses cinq voisins les plus proches
const nb = new Map(), garde = [];
for (const p of paires) { const a = `${p[0]}:${p[1]}`, b = `${p[2]}:${p[3]}`; if ((nb.get(a) ?? 0) >= 5 && (nb.get(b) ?? 0) >= 5) continue; nb.set(a, (nb.get(a) ?? 0) + 1); nb.set(b, (nb.get(b) ?? 0) + 1); garde.push(p.slice(0, 4)); }
writeFileSync(new URL('../src/donnees/semblables.json', import.meta.url), JSON.stringify(garde));
console.log(`${paires.length} paires, ${garde.length} gardées, ${nb.size} versets concernés`);
