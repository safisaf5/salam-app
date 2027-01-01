// Chaque écran laisse la place de la barre d'état. Sur iOS, une feuille modale est déjà dessous ; sur Android elle prend tout
// l'écran : sans marge haute, le titre se mélange à l'heure (« Mon Coran enregistré » et « Partager » avant la 1.2.0).
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
const dossier = new URL('../src/app/', import.meta.url);
let n = 0;
// les onglets sont dans un sous-dossier : « (onglets)/sourates.tsx »
const fichiers = (readdirSync(dossier, { recursive: true }) as string[]).filter((x) => x.endsWith('.tsx'));
assert.ok(fichiers.filter((f) => f.startsWith('(onglets)')).length >= 4);
for (const f of fichiers.filter((x) => !/(^|\/)[_+][^/]*$/.test(x))) {
  const t = readFileSync(new URL(f, dossier), 'utf8');
  const zones = [...t.matchAll(/<SafeAreaView[^>]*>/g)].map((m) => m[0]);
  assert.ok(zones.length || /<Bande\b/.test(t), `${f} : ni SafeAreaView ni Bande`);
  // et sur les côtés : en paysage, l'encoche d'un iPhone couvrait le début des lignes
  for (const z of zones) assert.ok(!/edges=/.test(z) || ['top', 'left', 'right'].every((c) => z.includes(`'${c}'`)), `${f} : ${z}`);
  n++;
}
// « Bande » remplace SafeAreaView sur six écrans : elle doit laisser elle-même la place de l'heure (perdue un moment dans la 1.3)
assert.match(readFileSync(new URL('../src/composants/Carreaux.tsx', import.meta.url), 'utf8'), /paddingTop: haut \|\| Platform\.OS === 'android' \? insets\.top : 0/);
// en paysage, la barre du haut flotte : posée à 0, elle passait sous l'heure (Android) et sous l'encoche (iPhone)
assert.match(readFileSync(new URL('index.tsx', dossier), 'utf8'), /flottante, top: insets\.top, left: insets\.left, right: insets\.right/);
// une zone qui défile ne doit pas être dans un bouton : le bouton garde le geste du doigt et le texte ne bouge plus (la fin des
// histoires était illisible jusqu'à la 1.2.6). Seule exception, l'écran principal, dont le bouton ne sert qu'en paysage
import ts from 'typescript';
let zones = 0, boutons = 0;
for (const d of ['../src/app/', '../src/composants/']) for (const f of (readdirSync(new URL(d, import.meta.url), { recursive: true }) as string[]).filter((x) => x.endsWith('.tsx'))) {
  const src = ts.createSourceFile(f, readFileSync(new URL(d + f, import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const voir = (x: ts.Node, bouton: boolean) => {
    const balise = ts.isJsxElement(x) ? x.openingElement : ts.isJsxSelfClosingElement(x) ? x : null, nom = balise?.tagName.getText(src);
    if (nom === 'ScrollView' || nom === 'FlatList') { zones++; assert.ok(!bouton || f === 'index.tsx', `${f} : ${nom} dans un Pressable`); }
    // une fenêtre sans « supportedOrientations » remet tout l'écran debout quand on lit en paysage (jusqu'à la 1.2.7)
    if (nom === 'Modal') assert.match(balise!.getText(src), /supportedOrientations=\{SENS\}/, `${f} : Modal en portrait seulement`);
    // VoiceOver et TalkBack annoncent un bouton par son rôle
    if (nom === 'Pressable') { boutons++; assert.match(balise!.getText(src), /accessibilityRole=|accessible=\{false\}|accessibilityHint=/, `${f} : bouton sans rôle, ${balise!.getText(src).slice(0, 90)}`); }
    ts.forEachChild(x, (y) => voir(y, bouton || (nom === 'Pressable' && ts.isJsxElement(x))));
  };
  voir(src, false);
}
assert.ok(zones > 10 && boutons > 50);
console.log(`écrans ok (${n}), ${zones} zones qui défilent, ${boutons} boutons`);

// un lien vers un écran est suivi : la liste de +native-intent connaît tous les écrans
const liens = readFileSync(new URL('+native-intent.tsx', dossier), 'utf8');
for (const f of fichiers.filter((x) => !/(^|\/)[_+][^/]*$/.test(x))) { const nom = f.replace(/^.*\//, '').replace('.tsx', ''); assert.ok(nom === 'index' || liens.includes(`'${nom}'`), `${nom} manque dans ECRANS (+native-intent)`); }
// Android : une couleur de texte « transparent » vaut 0, que React Native prend pour « pas de couleur » ; le mot caché revenait en noir
assert.match(readFileSync(new URL('../src/composants/Livre.tsx', import.meta.url), 'utf8'), /export const CACHE = ANDROID \? '#[0-9a-f]{6}01' : 'transparent'/);
