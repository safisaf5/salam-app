// Le vrai téléchargement, avec le code de l'app, pour une voix de chaque source : compte les fichiers et les octets reçus, puis
// coupe le réseau et relit tout. À lancer à la main, car il va sur Internet (environ 30 Mo) :
//   SALAM_DOCUMENTS=<dossier vide> node --no-warnings tests/horsligne_reel.ts [sourates…]
import './faux_expo/charge.mjs';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
const { enMo, estimer, horsLigne, SOURATES, telecharger } = await import('../src/lib/horsligne.ts');
const { recitantDe, versetAudio } = await import('../src/donnees/recitants.ts');
const { cleVoix } = await import('../src/lib/sonsLocaux.ts');
const { DOCUMENTS } = await import('./faux_expo/fichiers.mjs');
const { Coran } = await import('../src/moteur/coran.ts');
const coran = new Coran(JSON.parse(fs.readFileSync(new URL('../assets/coran/hafs.coran', import.meta.url), 'utf8')));
const sourates = process.argv.slice(2).map(Number), liste = sourates.length ? sourates : [112, 67];

const avant = new Map<string, unknown>();
for (const id of ['alafasy', 'husary', 'muaiqly', 'luhaidan', 'dosari']) {
  const r = recitantDe(id);
  for (const n of liste) {
    // ce que l'app joue avec le réseau, pour comparer
    for (let v = 1; v <= SOURATES[n - 1].versets; v += n === 67 ? 7 : 1) avant.set(`${id} ${n}:${v}`, await versetAudio(r, n, v, coran.verset(n, v).t.length));
    const e = await estimer(r, 'hafs', { quoi: 'sourate', n }), t = Date.now();
    await telecharger(r, 'hafs', { quoi: 'sourate', n }, e);
    while (horsLigne().etat === 'marche') await new Promise((ok) => setTimeout(ok, 50));
    const d = path.join(DOCUMENTS, 'sons', cleVoix(r), String(n)), f = fs.readdirSync(d), mp3 = f.filter((x) => x.endsWith('.mp3'));
    const octets = mp3.reduce((a, x) => a + fs.statSync(path.join(d, x)).size, 0);
    console.log(`${r.nom.padEnd(18)} ${SOURATES[n - 1].nom.padEnd(10)} ${String(mp3.length).padStart(3)} MP3, ${String(octets).padStart(9)} octets (annoncé ${enMo(e.octets!)}, reçu ${enMo(octets)}), ${f.includes('instants.json') ? `instants ${fs.statSync(path.join(d, 'instants.json')).size} octets` : 'sans instants'}, ${((Date.now() - t) / 1000).toFixed(1)} s, file « ${horsLigne().etat} », reste ${horsLigne().lots.length}`);
    assert.ok(!f.some((x) => x.endsWith('.part')) && mp3.length === (r.qc || r.ea ? SOURATES[n - 1].versets : 1));
  }
}
globalThis.fetch = () => Promise.reject(new Error('sans réseau'));
let mots = 0;
for (const [k, x] of avant) {
  const [id, place] = k.split(' '), [s, v] = place.split(':').map(Number), y = await versetAudio(recitantDe(id), s, v, coran.verset(s, v).t.length);
  assert.ok(y.url.startsWith('file://') && fs.existsSync(new URL(y.url)), k);
  assert.deepEqual({ ...y, url: '' }, { ...(x as object), url: '' }, `${k} : autres instants que sur le réseau`);
  mots += y.mots.length;
}
console.log(`sans réseau : ${avant.size} versets relus, mêmes instants qu'avec le réseau (${mots} mots)`);
