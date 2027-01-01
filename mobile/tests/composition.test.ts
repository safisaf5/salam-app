// Livre : les mêmes proportions partout. Une seule taille de lettres et un seul espace entre les mots, d'une ligne et d'une
// page à l'autre ; rien ne déborde de l'écran ; agrandi, tous les mots de la page restent là, dans l'ordre.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { composer, ESPACE_RUB, largeurA, MESURE, tailleLivre, type Ecriture, type LigneSource, type Morceau } from '../src/moteur/composition.ts';
const J = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const L = J('../src/donnees/livre2.json'), LH = J('../src/donnees/largeurs_hafs.json'), LW = J('../src/donnees/livre_warsh.json'), WW = J('../src/donnees/largeurs_warsh.json');
const fin: number[] = J('../assets/coran/warsh.coran').flatMap((x: any) => x.t.map((_: string, k: number) => (k === x.t.length - 1 ? x.v : 0)));
const pages: Record<Ecriture, LigneSource[][]> = { v2: [], v4: [], warsh: [] };
for (const e of ['v2', 'v4'] as const) pages[e] = L.map((pg: any[], p: number) => { let i = 0; return pg.map((l) => (Array.isArray(l[0]) ? { mots: l.map(([g, c]: [number, string]) => ({ g, c, l: largeurA(LH[e][p], i++) + (c.includes(' ') ? ESPACE_RUB : 0) })) } : l[0] < 0 ? { s: -l[0] } : { basmala: true })); });
pages.warsh = LW.map((pg: number[][]) => pg.map((l) => {
  if (l.length === 1) return l[0] < 0 ? { s: -l[0] } : { basmala: true as const };
  const mots: Morceau[] = [];
  for (let g = l[0]; g < l[1]; g++) { mots.push({ g, c: '', l: largeurA(WW.mots, g) }); if (fin[g]) mots.push({ g: -1 - g, c: '', l: largeurA(WW.numeros, fin[g] - 1) }); }
  return { mots };
}));
let lignes = 0, reduites = 0;
for (const e of Object.keys(pages) as Ecriture[]) for (const dispo of [304, 377, 414]) for (const zoom of [1, 1.3, 1.5, 1.75]) pages[e].forEach((src, p) => {
  const o = { ecriture: e, dispo, zoom, centre: p < 2 }, f = tailleLivre(o), r = composer(src, o);
  const mots = (x: readonly any[]) => x.flatMap((l) => (l.mots ? l.mots.map((m: Morceau) => m.g) : []));
  assert.deepEqual(mots(r), mots(src), `${e} page ${p + 1}`);
  for (const l of r) if ('mots' in l) {
    lignes++;
    assert.ok(Math.abs(l.blanc / l.f - MESURE[e].espace) < 1e-9, 'un seul espace entre les mots');
    assert.ok(l.f <= f + 1e-9); if (l.f < f * 0.985) reduites++;
    assert.ok(l.f >= f * 0.965 || p < 2, `${e} page ${p + 1} : une ligne à ${(100 * l.f / f).toFixed(0)} % de la taille des autres`);
    if (zoom > 1) assert.ok(l.mots[0].g >= 0 || l === r.find((x) => 'mots' in x), `${e} page ${p + 1} : un numéro commence une ligne`);
    const w = l.mots.reduce((n, m) => n + m.l * l.f, 0) + l.blanc * (l.mots.length - 1);
    assert.ok(w <= dispo + 0.01, `${e} page ${p + 1} déborde`);
    if (zoom > 1) assert.equal(l.f, f, 'agrandi, une seule taille partout');
  }
});
assert.ok(reduites / lignes < 0.02, `${reduites} lignes réduites sur ${lignes}`);
console.log(`composition ok (${lignes} lignes, ${reduites} plus longues que l'écran)`);
