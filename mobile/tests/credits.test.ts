// Les crédits suivent l'app : chaque site contacté par le code, chaque voix, chaque police et chaque donnée livrée doit
// être citée ; et rien de protégé ni de personnel ne doit entrer dans la version publique.
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { AVIS, AVIS_AR, CREDITS, DONNEES } from '../src/donnees/credits.ts';
const lire = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const fichiers = (d: string): string[] => readdirSync(new URL(d, import.meta.url), { withFileTypes: true })
  .flatMap((x) => (x.isDirectory() ? fichiers(`${d}${x.name}/`) : /\.tsx?$/.test(x.name) ? [`${d}${x.name}`] : []));
const tout = JSON.stringify(CREDITS);

// site contacté → comment il est nommé dans les crédits et dans « Tes données »
const SITES: Record<string, [string, string]> = {
  'static.qurancdn.com': ['Quran Foundation', 'Quran Foundation'], 'verses.quran.foundation': ['Quran Foundation', 'Quran Foundation'],
  'api.quran.com': ['Quran Foundation', 'Quran Foundation'], 'verses.quran.com': ['Quran Foundation', 'Quran Foundation'],
  'qurancomplex.gov.sa': ['Complexe du roi Fahd', 'Complexe du roi Fahd'], 'fonts.gstatic.com': ['Google Fonts', 'Google Fonts'],
  'www.mp3quran.net': ['mp3quran.net', 'mp3quran.net'], 'cdn.mp3quran.net': ['mp3quran.net', 'mp3quran.net'], 'api.qurancdn.com': ['Quran Foundation', 'Quran Foundation'],
  'raw.githubusercontent.com': ['GitHub', 'GitHub'], 'everyayah.com': ['EveryAyah', 'EveryAyah'], 'huggingface.co': ['DeepFilterNet', 'Hugging Face'],
};
const vus = new Set<string>();
for (const f of fichiers('../src/')) {
  if (f.endsWith('donnees/credits.ts') || f.endsWith('donnees/lecons.ts')) continue;   // des liens à toucher, pas des appels
  assert.ok(!/simuler[^\n]*__DEV__|__DEV__[^\n]*simuler/.test(lire(f)), `${f} : les essais passent par src/lib/essai.ts`);
  for (const m of lire(f).matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/g)) { vus.add(m[1]); assert.ok(SITES[m[1]], `${f} contacte ${m[1]}, absent des crédits`); }
}
assert.deepEqual([...vus].sort(), Object.keys(SITES).sort(), 'un site cité n’est plus utilisé');
const donnees = DONNEES.map((d) => d.texte).join(' ');
for (const [c, d] of Object.values(SITES)) { assert.ok(tout.includes(c), c); assert.ok(donnees.includes(d), `${d} manque dans « Tes données »`); }
// absents du code : l'API de Quran Foundation renvoie les voix d'Al-Husary vers QuranicAudio, et ses minutages viennent de quran-align
assert.ok(donnees.includes('QuranicAudio'));
assert.ok(/quran-align.*Collin Fair.*Creative Commons BY 4\.0/.test(tout));

// modèles : même licence et mêmes sources publiques que leurs fiches sur Hugging Face, le reste sans le nommer
const modeles = CREDITS.flatMap((p) => p.liste).find((c) => c.nom.startsWith('Modèles Salam'))!;
assert.equal(modeles.licence, 'Creative Commons BY-NC 4.0');
for (const x of ['Muaalem v3', 'Al-Ikhlas recitations', 'RetaSy', 'GreenTech', 'mp3quran.net', 'jeux de données privés']) assert.ok(modeles.texte.includes(x), x);

// chaque récitant proposé est nommé
for (const [, nom] of lire('../src/donnees/recitants.ts').matchAll(/nom: '([^'(]+?)(?: \(|')/g)) assert.ok(tout.includes(nom), `${nom} manque dans les crédits`);
// polices livrées ou téléchargées
for (const p of ['KFGQPC', 'QCF', 'Amiri Quran', 'Hanken Grotesk']) assert.ok(tout.includes(p), p);
// avis demandé par la licence de Quran Muaalem : montré avant la première récitation et dans les crédits, en français et en arabe
for (const f of ['../src/app/accueil.tsx', '../src/app/credits.tsx']) assert.ok(/\{AVIS\}/.test(lire(f)) && /\{AVIS_AR\}/.test(lire(f)), f);
const accueil = lire('../src/app/accueil.tsx');
assert.ok(accueil.indexOf('{AVIS}') < accueil.indexOf('Ta lecture'), 'l’avis doit se voir sans faire défiler, même sur un petit écran');
assert.ok(/se tromper/.test(AVIS) && /professeur/.test(AVIS) && AVIS_AR.length > 80);

// les fichiers du dépôt disent la même chose que l'app, en anglais (scripts/credits-en.json)
const EN: Record<string, string> = JSON.parse(lire('../scripts/credits-en.json'));
const credits = lire('../CREDITS.md'), conf = lire('../PRIVACY.md');
for (const p of CREDITS) for (const c of p.liste) assert.ok(EN[c.texte] && credits.includes(EN[c.texte]) && EN[c.licence] && credits.includes(EN[c.licence]), `CREDITS.md : ${c.nom} (relancer scripts/credits.mjs)`);
for (const d of DONNEES) assert.ok(EN[d.texte] && conf.includes(EN[d.texte]), `PRIVACY.md : ${d.titre} (relancer scripts/credits.mjs)`);
const licences: { paquets: { nom: string; licence: string }[]; textes: Record<string, string> } = JSON.parse(lire('../src/donnees/licences.json'));
assert.ok(licences.paquets.length > 40);
for (const p of licences.paquets) assert.ok(licences.textes[p.licence]?.length > 300, `${p.nom} : texte de la licence ${p.licence}`);

// réglages de la version publiée
const app = JSON.parse(lire('../app.json')).expo;
assert.equal(app.android.allowBackup, false, '« Tes données » dit que les sauvegardes Android sont coupées');
assert.equal(app.plugins.find((x: unknown) => Array.isArray(x) && x[0] === 'expo-audio')[1].enableBackgroundPlayback, false);
assert.deepEqual(app.android.permissions, ['android.permission.RECORD_AUDIO', 'android.permission.POST_NOTIFICATIONS']);
console.log(`crédits ok (${vus.size} sites, ${licences.paquets.length} logiciels)`);
