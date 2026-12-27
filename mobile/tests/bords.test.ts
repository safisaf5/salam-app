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
for (const [x, n] of [['../src/app/index.tsx', 1], ['../src/composants/Livre.tsx', 4]] as const) {
  const t = lire(x);
  assert.equal(t.split('bd.avant').length - 1, n, `${x} : bd.avant`); assert.equal(t.split('bd.apres').length - 1, n, `${x} : bd.apres`);
}
// mushaf Hafs (QCF) : la ligne entière est un seul texte ; mot par mot, 13 mots étaient coupés, dont ٱلرَّحۡمَٰنِ en 1:1
assert.match(lire('../src/composants/Livre.tsx'), /<Text style=\{\{ fontFamily: famille, fontSize: fk[^>]*>\s*\{mots\.map/);
// blanc entre les mots QCF : pris dans la police livrée avec l'app, sinon sa largeur dépend du téléphone (deux fois moins
// sur iPhone que sur Android), et il compte dans la mesure de la ligne
assert.match(lire('../src/composants/Livre.tsx'), /const blanc = \(f: number\) => <Text style=\{\{ fontFamily: P\.normal/);
assert.match(lire('../src/composants/Livre.tsx'), /\{i \? blanc\(fs\) : null\}\{c\}/);
assert.doesNotMatch(lire('../src/composants/Livre.tsx'), /\\u2009/);
// Warsh : seule la dernière ligne d'une sourate peut s'arrêter avant le bord (page 77, la 2e ligne s'arrêtait trop tôt)
assert.match(lire('../src/composants/Livre.tsx'), /courte = !centre && \(!suivante \|\| suivante\.length === 1\)/);
assert.match(lire('../src/composants/Livre.tsx'), /mesurees\[k\]! \/ fs \+ 0\.2 \* blancs/);   // et ses mots ne se touchent pas
console.log('bords ok');
