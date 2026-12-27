// Chaque thème, avec chaque couleur principale, reste lisible : le texte posé sur un bouton plein, et la couleur principale
// posée sur le fond (numéros de versets, liens). En Nuit, les couleurs foncées donnaient du noir sur bleu nuit jusqu'à la 1.2.7.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const js = ts.transpileModule(readFileSync(new URL('../src/theme.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const m: any = {};
new Function('exports', 'require', js)(m, () => ({ teintesPour: () => {} }));
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let n = 0;
for (const t of m.THEMES) for (const accent of [null, ...m.ACCENTS]) {
  m.appliquerTheme(t.id, accent);
  const { cobalt, fond, sombre } = m.C, ou = `${t.nom}, ${accent ?? 'couleur du thème'}`;
  assert.ok(contraste(sombre ? fond : '#ffffff', cobalt) >= 4.5, `${ou} : texte d'un bouton ${contraste(sombre ? fond : '#ffffff', cobalt).toFixed(1)}`);
  assert.ok(contraste(cobalt, fond) >= 4.5, `${ou} : sur le fond ${contraste(cobalt, fond).toFixed(1)}`);
  n++;
}
for (const c of [...m.ACCENTS, ...m.ROUGES]) assert.ok(m.NOMS_COULEURS[c], `couleur sans nom : ${c}`);
console.log(`thèmes ok (${n} combinaisons)`);
