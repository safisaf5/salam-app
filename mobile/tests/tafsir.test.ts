// Le tafsir livré avec l'app : les 114 sourates, chaque verset traduit et commenté une fois, sans reste de balises.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const lire = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const sourates: { versets: number }[] = JSON.parse(lire('../src/donnees/sourates.json'));
const lignes = lire('../assets/tafsir/ibn-kathir.tafsir').split('\n');
assert.equal(lignes.length, 114);
let passages = 0, versets = 0;
lignes.forEach((l, i) => {
  const s = i + 1, x: { titre: string; intro: string[]; groupes: { debut: number; fin: number; versets: string[]; commentaire: string[] }[] } = JSON.parse(l);
  assert.ok(x.titre, `${s} : titre`);
  let v = 1;
  for (const g of x.groupes) {
    assert.equal(g.debut, v, `${s}:${v} : passage suivant à ${g.debut}`);
    assert.equal(g.versets.length, g.fin - g.debut + 1, `${s}:${g.debut}`);
    assert.ok(g.versets.every(Boolean) && g.commentaire.some((t) => t && !t.startsWith('# ')), `${s}:${g.debut} : vide`);
    v = g.fin + 1; passages++; versets += g.versets.length;
  }
  assert.equal(v - 1, sourates[i].versets, `sourate ${s}`);
  for (const t of [...x.intro, ...x.groupes.flatMap((g) => [...g.versets, ...g.commentaire])]) {
    assert.ok((t.match(/\*/g) ?? []).length % 2 === 0, `${s} : italique ouvert, « ${t.slice(0, 60)} »`);
    assert.ok(!/\[\[|\]\]|@@|(?<!\w)_|[\u0621-\u064a]/.test(t), `${s} : balise ou arabe, « ${t.slice(0, 60)} »`);
  }
});
// la version publique ne propose et ne contient que ce texte-là
const lib = lire('../src/lib/tafsir.ts');
assert.match(lib, /\.\.\.\(PUBLIQUE \? \[\] : \[\{ id: 'moderne'/);
assert.match(lire('../src/donnees/tafsirLocal.ts'), /= null;/);
console.log(`tafsir ok (114 sourates, ${passages} passages, ${versets} versets)`);
