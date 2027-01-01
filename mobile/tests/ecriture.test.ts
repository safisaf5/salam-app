// L'écriture du Coran dans les polices du Complexe : pas de signe qui n'existe pas dans la récitation, pas de lettre détachée.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lier, versAmiri, versQPC, versWarshV21 } from '../src/moteur/ecriture.ts';
const J = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const hafs: { s: number; v: number; t: string[] }[] = J('../assets/coran/hafs.coran'), warsh: typeof hafs = J('../assets/coran/warsh.coran');
const nu = (t: string) => t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D1\u06D6-\u06ED\u08C9-\u08FF\u0640\u0621\u0623\u0625\u0627\u0671\u0622\u0870-\u0888]/g, '');
// devant un ب, le tanwin s'écrit voyelle + petit mîm ; ailleurs, jamais de petit mîm après un tanwin
let mim = 0, ouverts = 0;
for (const x of hafs) x.t.forEach((t, k) => {
  const q = versQPC(t), suite = x.t[k + 1];
  assert.equal(nu(q), nu(t), `${x.s}:${x.v} ${t}`);                       // les lettres ne changent pas
  assert.doesNotMatch(q, /[\u064B-\u064D][\u06E2\u06ED]|\u06DF|\u06EB/, `${x.s}:${x.v} ${q}`);
  if (/[\u064E-\u0650][\u06E2\u06ED]\u0627?\u0649?$/.test(q) && suite) { mim++; assert.equal(suite.replace(/^[\u0671\u0627]/, '')[0], '\u0628', `${x.s}:${x.v} ${q} devant ${suite}`); }
  if (/[\u0656\u0657\u065E]/.test(q)) ouverts++;
  assert.doesNotMatch(q, /[\u08F0-\u08F2]/, 'absents de la police de secours');
});
assert.ok(mim > 250 && ouverts > 5000, `${mim} ${ouverts}`);
for (const [avant, apres] of [['\u0623\u064F\u0648\u06DF\u0644', '\u0623\u064F\u0648\u0652\u0644']]) assert.equal(versQPC(avant), apres);
for (const x of warsh) for (const t of x.t) { const q = versWarshV21(t); assert.equal(nu(q), nu(t), `${x.s}:${x.v}`); assert.doesNotMatch(q, /[\u0870-\u0888\u08C9\u08F0-\u08F2]/, `${x.s}:${x.v} ${q}`); }
// morceaux colorés sur Android : rien ne se perd, lam-alif jamais coupé, un liant entre deux lettres liées
const essai = lier([{ t: '\u0644' }, { t: '\u0627\u0653' }, { t: '\u0628\u0650' }, { t: '\u0633' }]);
assert.equal(essai.map((p) => p.t).join('|'), '\u0644\u0627\u0653|\u0628\u0650\u200D|\u200D\u0633');
// widgets iPhone : versets écrits pour la police Amiri, assez courts pour tenir sur une ligne sans être réduits
const textes = new Map(hafs.map((x) => [`${x.s}:${x.v}`, versAmiri(x.t.join(' '))]));
const widgets: { s: number; v: number; a: string; p: boolean; l: number }[] = J('../targets/widget/versets.json');
for (const x of widgets) { assert.equal(x.a, textes.get(`${x.s}:${x.v}`), `widget ${x.s}:${x.v}`); assert.ok(x.l > 1 && x.l <= (x.p ? 5.75 : 11), `largeur ${x.s}:${x.v}`); }
assert.ok(widgets.filter((x) => x.p).length >= 30);
// activité en direct : iOS compare les deux copies de ses champs
const copie = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
assert.equal(copie('../targets/widget/RecitationAttributes.swift'), copie('../modules/salam-activite/ios/RecitationAttributes.swift'));
console.log(`écriture ok (${mim} tanwin devant ب, ${ouverts} tanwin ouverts)`);
