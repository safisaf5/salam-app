// Les 604 pages Hafs du Livre (src/donnees/livre2.json, scripts/construire_livre_hafs.py) : 15 lignes par page, chaque mot
// du Coran une seule fois et dans l'ordre, chaque titre de sourate et chaque basmala une seule fois, juste avant le verset 1.
// L'ancien fichier (tiré de l'API quran.com) montrait 18 titres deux fois, sans leur basmala.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
type Ligne = [number, string][] | [number];
const lire = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const livre: Ligne[][] = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : lire('../src/donnees/livre2.json');
const coran: { s: number; v: number; t: string[] }[] = lire('../assets/coran/hafs.coran');
const debut = new Map<number, number>(); let total = 0;
for (const x of coran) { if (x.v === 1) debut.set(total, x.s); total += x.t.length; }

assert.equal(livre.length, 604);
livre.forEach((pg, i) => assert.equal(pg.length, i < 2 ? 8 : 15, `page ${i + 1} : ${pg.length} lignes`));

let attendu = 0, titre: number | null = null, basmala = false, versets = 0;
const lignes = livre.flatMap((pg, i) => pg.map((l) => ({ l, p: i + 1 })));
for (const { l, p } of lignes) {
  if (!Array.isArray(l[0])) {
    const x = l[0] as number;
    if (x < 0) { assert.equal(titre, null, `page ${p} : titre de la sourate ${-x} affiché deux fois`); titre = -x; }
    else { assert.ok(titre && !basmala, `page ${p} : basmala sans titre`); basmala = true; }
    continue;
  }
  for (const [g, c] of l as [number, string][]) {
    if (g < 0) { versets++; continue; }
    const s = debut.get(g);
    if (s) {
      assert.equal(titre, s, `page ${p} : la sourate ${s} commence sans son titre`);
      assert.equal(basmala, s !== 1 && s !== 9, `page ${p} : basmala de la sourate ${s}`);
      titre = null; basmala = false;
    }
    assert.equal(g, attendu, `page ${p} : mot ${g} au lieu de ${attendu}`);
    assert.ok(c.length > 0);
    attendu++;
  }
}
assert.equal(attendu, total); assert.equal(versets, 6236);
// les glyphes d'une page se suivent dans sa police, à partir de U+FC41
livre.forEach((pg, i) => {
  let u = 0xfc41;
  for (const l of pg) if (Array.isArray(l[0])) for (const [, c] of l as [number, string][]) for (const x of c) if (x !== ' ') assert.equal(x.charCodeAt(0), u++, `page ${i + 1} : glyphe`);
});
console.log(`livre ok (604 pages, ${total} mots, ${versets} versets)`);
