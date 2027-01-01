// Aucun mot du Coran rogné au bord de sa boîte (src/composants/bords.ts). Avant la 1.2.0, « حُوبًا » perdait son alif et le
// tanwin de « كَثِيراً » était coupé sur Android. Les dépassements sont ceux mesurés dans les polices par
// scripts/mesurer_polices.py ; ce test vérifie que la marge les couvre et que chaque boîte la porte des deux côtés.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { bordsTexte, DEPASSE } from '../src/composants/bords.ts';
for (const f of [14, 22, 28, 46]) {
  const i = bordsTexte(f, false), a = bordsTexte(f, true);
  assert.ok((i.style.paddingHorizontal as number) >= f * DEPASSE.texte && i.style.marginHorizontal === -(i.style.paddingHorizontal as number));
  // Android : l'espace insécable (0,22 cadratin) élargit le contenu, la marge négative le rend ; moins d'un demi-pixel manque
  assert.equal(a.avant, '\u00A0'); assert.equal(a.apres, '\u00A0'); assert.equal(a.style.paddingHorizontal, undefined);
  assert.ok(f * DEPASSE.texte + (a.style.marginHorizontal as number) < 0.5);
}
assert.ok(DEPASSE.texte >= 0.23 && DEPASSE.qcf >= 0.52);
const lire = (x: string) => readFileSync(new URL(x, import.meta.url), 'utf8');
for (const [x, n] of [['../src/app/index.tsx', 1]] as const) {
  const t = lire(x);
  assert.equal(t.split('bd.avant').length - 1, n, `${x} : bd.avant`); assert.equal(t.split('bd.apres').length - 1, n, `${x} : bd.apres`);
}
// Livre : la ligne entière est un seul texte ; mot par mot, 13 mots étaient coupés, dont ٱلرَّحۡمَٰنِ en 1:1
assert.match(lire('../src/composants/Livre.tsx'), /<Text allowFontScaling=\{false\} [^>]*style=\{\{ fontFamily: ecrite, fontSize: l\.f[^>]*>\s*\{l\.mots\.map/);
// blanc entre les mots : pris dans la police livrée avec l'app, sinon sa largeur dépend du téléphone (deux fois moins sur
// iPhone que sur Android). Sa largeur dans cette police est celle que le code annonce
assert.match(lire('../src/composants/Livre.tsx'), /const blanc = \(n: number\) => <Text style=\{\{ fontFamily: P\.normal/);
const h = readFileSync(new URL('../assets/fonts/HankenGrotesk-Regular.ttf', import.meta.url)), u16 = (o: number) => h.readUInt16BE(o), T: Record<string, number> = {};
for (let i = 0; i < u16(4); i++) T[h.toString('latin1', 12 + 16 * i, 16 + 16 * i)] = h.readUInt32BE(20 + 16 * i);
const s4 = [...Array(u16(T.cmap + 2)).keys()].map((i) => T.cmap + h.readUInt32BE(T.cmap + 8 + 8 * i)).find((s) => u16(s) === 4)!, n4 = u16(s4 + 6) / 2;
const k4 = [...Array(n4).keys()].find((k) => u16(s4 + 14 + 2 * k) >= 0xA0)!, ro = s4 + 16 + 6 * n4 + 2 * k4, ecart = 0xA0 - u16(s4 + 16 + 2 * n4 + 2 * k4);
const g = ((u16(ro) ? u16(ro + u16(ro) + 2 * ecart) : 0xA0) + u16(s4 + 16 + 4 * n4 + 2 * k4)) & 0xffff;
const largeur = u16(T.hmtx + 4 * Math.min(g, u16(T.hhea + 34) - 1)) / u16(T.head + 18);
assert.equal(largeur, Number(lire('../src/composants/Livre.tsx').match(/ESPACE_HANKEN = ([\d.]+)/)![1]), 'largeur de l’espace insécable');
console.log('bords ok');
