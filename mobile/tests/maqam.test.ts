// Les maqams : la hauteur de la voix, le même calcul que l'entraînement, la voix fredonnée et « Répète après moi ».
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { centsDe, GAMME, MAQAMS, type Phrase } from '../src/donnees/maqams.ts';
import { comparerChant } from '../src/moteur/chant.ts';
import { fredonner, type Note } from '../src/moteur/fredon.ts';
import { reconnaitre, reunir, rouleau, verdict } from '../src/moteur/maqam.ts';
import { enHz, melodie, sansSautsOctave, SR, SuiviMelodie } from '../src/moteur/melodie.ts';
const lire = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const mod = lire('../src/donnees/maqam_modele.json'), ref = lire('donnees/maqam_reference.json');

// une voix fabriquée, de très grave à très aiguë : la note trouvée est juste à quelques cents près
let pire = 0;
for (let m = 39; m <= 74; m += 1.37) {
  const f = enHz(m), x = new Float32Array(SR / 2);
  for (let i = 0; i < x.length; i++) for (let k = 1; k <= 10 && k * f < 7000; k++) x[i] += (0.15 * Math.sin((2 * Math.PI * k * f * i) / SR + k)) / k;
  const h = Array.from(melodie(x).h);
  assert.ok(h.every((v) => v > 0), `note perdue à ${f.toFixed(0)} Hz`);
  const e = h.map((v) => Math.abs(v - m) * 100).sort((a, b) => a - b)[Math.floor(h.length * 0.9)];
  pire = Math.max(pire, e);
}
assert.ok(pire < 12, `écart de ${pire.toFixed(1)} cents`);
// du bruit ou du silence ne donnent pas de note, et l'app ne donne pas de nom
const bruit = new Float32Array(SR * 20); let g = 7; for (let i = 0; i < bruit.length; i++) { g = (g * 48271) % 2147483647; bruit[i] = (g / 2147483647 - 0.5) * 0.3; }
assert.ok(melodie(bruit).h.filter((v) => v > 0).length < 60);
assert.equal(verdict(reconnaitre(melodie(bruit).h, mod)).sorte, 'court');
assert.equal(verdict(reconnaitre(melodie(new Float32Array(SR * 20)).h, mod)).sorte, 'court');
assert.equal(melodie(new Float32Array(100)).h.length, 0);

const notes = (m: (typeof MAQAMS)[0], p: Phrase, s = 0.42): Note[] => p.map((n) => (n ? { cents: centsDe(m, n[0]), duree: n[1] * s } : { cents: NaN, duree: 0.6 }));
// au fil du micro, par morceaux de toutes tailles : la même mélodie que d'un seul coup
const son = fredonner(notes(MAQAMS[0], GAMME), 150), s = new SuiviMelodie();
for (let i = 0, k = 0; i < son.length; k++) { const n = [160, 1000, 4410, 37][k % 4]; s.ajouter(son.subarray(i, i + n)); i += n; }
assert.deepEqual(Array.from(s.finir().h), Array.from(melodie(son).h));

const faussee = Float32Array.from({ length: 200 }, (_, i) => (i >= 90 && i < 105 ? 43 : i > 150 ? 62 : 55));
assert.deepEqual([...new Set(sansSautsOctave(faussee))], [55, 62]);

// le même calcul que training/maqam_modele.py et maqam_reseau.py
const ort = existsSync(new URL('node_modules/onnxruntime-node', import.meta.url)) ? createRequire(import.meta.url)('onnxruntime-node') : null;
const sess = ort && await ort.InferenceSession.create(new URL('../assets/model/maqam.onnx', import.meta.url).pathname);
const reseau = async (h: ArrayLike<number>) => { const { x, temps } = rouleau(h); return (await sess.run({ melodie: new ort.Tensor('float32', x, [1, 3, temps, 60]) })).scores.data as Float32Array; };
for (const c of ref) {
  const h = Float32Array.from(c.h), r = reconnaitre(h, mod);
  for (const o of r.ordre) assert.ok(Math.abs(o.p - c.portraits[mod.noms.indexOf(o.nom)]) < 1e-3, `${c.gamme} ${o.nom} ${o.p}`);
  assert.equal(r.ordre[0].nom, c.gamme);
  if (sess) (await reseau(h)).forEach((v, i) => assert.ok(Math.abs(v - c.reseau[i]) < 5e-3, `réseau ${c.gamme} ${mod.noms[i]}`));
}

// chaque maqam fredonné par l'app est reconnu, avec sa note de repos, à deux hauteurs de voix
const repos = (hz: number) => (69 + 12 * Math.log2(hz / 440)) % 12;
for (const m of MAQAMS) {
  for (const hz of [146.8, 233]) {
    const h = melodie(fredonner(notes(m, [...m.phrases[0], null, ...m.phrases[1], null, ...m.phrases[2], null, ...GAMME, null]), hz)).h;
    let r = reconnaitre(h, mod); if (sess) r = reunir(r, await reseau(h), mod.noms);
    assert.ok(r.ordre.slice(0, sess ? 1 : 2).some((o) => o.nom === m.id), `${m.nom} à ${hz} Hz : ${r.ordre.slice(0, 3).map((o) => `${o.nom} ${o.p.toFixed(2)}`)}`);
    const e = Math.abs(((r.repos[m.id] - repos(hz) + 18) % 12) - 6);
    if (r.ordre[0].nom === m.id) assert.ok(e < 0.5, `${m.nom} : note de repos à ${e.toFixed(1)} demi-tons`);
  }
  // la gamme monte, tient dans l'octave, et la note à écouter n'est pas celle du repos
  assert.ok(m.cents.length === 7 && m.cents[0] === 0 && m.cents.every((c, i) => i === 0 || (c > m.cents[i - 1] && c < 1200)));
  assert.ok(m.cle > 1 && m.phrases.length === 3 && m.exemples.length === 2 && centsDe(m, 8) === 1200 && centsDe(m, 0) === m.cents[6] - 1200);

  // « Répète après moi » : une autre hauteur et un autre rythme, tout est juste ; une seule note faussée, elle seule est signalée
  for (const p of m.phrases) {
    const cible = notes(m, p), juste = comparerChant(melodie(fredonner(notes(m, p, 0.6), 205)).h, cible);
    assert.equal(juste?.justes, cible.length, `${m.nom} ${juste?.notes.map((n) => n.cents)}`);
    const k = p.findIndex((n, i) => i > 0 && i < p.length - 1 && n![1] >= 1 && n![0] === m.cle);
    if (k < 0) continue;
    const faux = notes(m, p, 0.6); faux[k] = { ...faux[k], cents: faux[k].cents + 75 };
    const c = comparerChant(melodie(fredonner(faux, 130)).h, cible)!;
    assert.ok(c.notes[k].cents! > 45 && c.justes >= cible.length - 1, `${m.nom} note ${k + 1} : ${c.notes.map((n) => n.cents)}`);
  }
}
assert.equal(comparerChant(new Float32Array(400), notes(MAQAMS[0], GAMME)), null);
console.log(`maqams ok : hauteur à ${pire.toFixed(1)} cents près, ${MAQAMS.length} maqams reconnus${sess ? ' par les deux modèles' : ' (portraits seuls)'}`);
