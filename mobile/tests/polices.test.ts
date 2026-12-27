// Premier lancement avec une connexion lente : les polices du Coran arrivent après l'affichage. Le téléphone garde la
// largeur mesurée sous un nom de police même si elle n'était pas là : ce nom ne doit donc être donné qu'une fois la police
// chargée (policePrete), sur tout ce qui s'affiche à l'ouverture. Vu sur iOS le 23.12.2026 : grands blancs entre les mots.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const lire = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
for (const f of ['../src/app/index.tsx', '../src/composants/BandeauSourate.tsx', '../src/composants/Livre.tsx']) {
  const brut = [...lire(f).matchAll(/fontFamily: (POLICE_LIVRE|POLICE_CORAN|complexe \?[^,]*|police\b(?!,))/g)].map((m) => m[0]);
  assert.deepEqual(brut, [], `${f} : passer par policePrete()`);
}
const index = lire('../src/app/index.tsx');
// la liste et le Livre sont refaits quand les polices arrivent
assert.equal(index.match(/key=\{policesTexte \? 'polices' : 'sans-polices'\}/g)?.length, 2);
assert.match(lire('../src/lib/polices.ts'), /policePrete = \(famille: string\)[^=]*=> \(Font\.isLoaded\(famille\) \? famille : undefined\)/);
// la police Warsh du Complexe (3.0) a les signes de pause ۖ ۗ ۘ, pas ۙ ۚ ۛ : ceux-là passent par ecrireMot, sinon toute la
// dernière lettre du mot prend une police du système (2 037 mots, vu sur iPhone le 26.12.2026)
const signes = new Set(Object.values(JSON.parse(lire('../src/donnees/waqf_warsh.json')) as Record<string, Record<string, string>>).flatMap((v) => Object.values(v)));
const ailleurs = new RegExp(lire('../src/composants/ecriture.tsx').match(/SIGNES_HAFS = \/(.*)\/;/)![1]);
for (const s of signes) assert.ok(/^[\u06D6-\u06D8]$/.test(s) !== ailleurs.test(s), `signe ${s}`);
for (const f of ['../src/app/index.tsx', '../src/composants/Livre.tsx', '../src/composants/FeuilleTajwid.tsx']) assert.doesNotMatch(lire(f), /ecrire(Warsh)?\((riwaya, )?[xp]\.t\)/, `${f} : écrire les mots avec ecrireMot()`);
console.log('polices ok');
