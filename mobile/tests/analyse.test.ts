// Le moteur TypeScript doit rendre exactement l'analyse du service Python (tests/donnees/analyses.json).
import { readFileSync } from 'node:fs';
import { Coran } from '../src/moteur/coran.ts';
import { analyser } from '../src/moteur/analyse.ts';
const coran = new Coran(JSON.parse(readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const cas = JSON.parse(readFileSync(new URL('./donnees/analyses.json', import.meta.url), 'utf8'));
const proche = (a: any, b: any): boolean => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 2e-3;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => proche(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') return Object.keys({ ...a, ...b }).every((k) => proche(a[k], b[k]));
  return a === b;
};
// au niveau « apprenant », le Python de l'époque donnait la chadda oubliée ou en trop en conseil ; depuis les niveaux (18.12.2026),
// c'est une faute dès le niveau Voyelles. On ramène l'analyse à l'ancienne règle avant de comparer.
const ancienneRegle = (r: any) => ({ ...r, mots: r.mots.map((m: any) => {
  const DOUCES = ['shadda', 'chadda_ajoutee'];
  if (!m.regles.some((x: string) => DOUCES.includes(x))) return m;
  const garde = (_: unknown, i: number) => !DOUCES.includes(m.regles[i]);
  const regles = m.regles.filter(garde);
  return { ...m, ok: !regles.length, regles, zones: m.zones.filter(garde), remarques: m.remarques.filter(garde),
    conseils: [...m.conseils, ...m.remarques.filter((_: unknown, i: number) => DOUCES.includes(m.regles[i]))] };
}) });
const trier = (r: any) => ({ ...r, mots: r.mots.map((m: any) => ({ ...m, conseils: [...m.conseils].sort() })) });
// tolérances ajoutées depuis (seuil de fin de verset, liaisons, sons en trop) : l'app peut relever moins de fautes que
// la référence, jamais une de plus
const moins = (r: any, a: any) => r.mots.length === a.mots.length && r.mots.every((m: any, i: number) => {
  const reste = [...a.mots[i].remarques, ...a.mots[i].conseils];
  return [...m.remarques, ...m.conseils].every((x: string) => { const k = reste.indexOf(x); if (k < 0) return false; reste.splice(k, 1); return true; });
});
let toleres = 0;
let ok = 0; const faux: any[] = [];
for (const c of cas) {
  const n = coran.verset(c.s, c.v).t.length;
  let r: any = analyser({ entendu: c.entendu, probs: c.probs, temps: c.temps },
    { mots: coran.mots(c.s, c.v, c.debut - 1, c.fin), finDeVerset: c.fin === n, niveau: c.niveau, premierIndex: c.debut, duree: c.duree });
  if (c.niveau === 'apprenant') { r = trier(ancienneRegle(r)); c.attendu = trier(c.attendu); }
  if (proche(r, c.attendu)) ok++;
  else if (moins(r, c.attendu)) toleres++;
  else faux.push({ id: c.id, s: c.s, v: c.v, d: c.debut, f: c.fin, niveau: c.niveau,
    diff: r.mots.map((m: any, i: number) => proche(m, c.attendu.mots[i]) ? null : { ts: m, py: c.attendu.mots[i] }).filter(Boolean).slice(0, 1) });
}
console.log(`analyses identiques : ${ok}/${cas.length}, plus tolérantes : ${toleres}`);
for (const f of faux.slice(0, 3)) console.log(JSON.stringify(f));
process.exitCode = ok + toleres === cas.length && toleres <= 40 ? 0 : 1;
