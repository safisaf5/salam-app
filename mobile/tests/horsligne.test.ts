// Écouter sans Internet : la file de téléchargement et le choix entre le téléphone et le réseau, avec le code de l'app, un vrai
// dossier et un faux site (tests/faux_expo). Le même code contre les vrais sites : tests/horsligne_reel.ts.
import './faux_expo/charge.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const H = await import('../src/lib/horsligne.ts');
const { autresRecitants, recitantDe, recitantsDe, pistesVerset, versetAudio } = await import('../src/donnees/recitants.ts');
const { cleVoix, estMp3, parVerset } = await import('../src/lib/sonsLocaux.ts');
const { NB_VERSETS_WARSH } = await import('../src/donnees/warsh.ts');
const { DOCUMENTS, Paths } = await import('./faux_expo/fichiers.mjs');
const { AppState, sortis } = await import('./faux_expo/divers.mjs');

// ---- le faux site : des MP3 dont la taille suit l'adresse, les minutages des trois services, et des pannes à la demande
let panne: 'aucune' | 'coupe' | 'page' = 'aucune', vus: string[] = [], portions: string[] = [];
const absents = new Set<string>(), pages = new Set<string>(), refuses = new Set<string>();
let lent = '', ouvrir: (() => void) | null = null;             // ce son-là s'arrête au milieu jusqu'à ouvrir()
const octetsDe = (u: string) => 2000 + [...u].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9000, 7);
const son = (u: string) => { const b = new Uint8Array(octetsDe(u)).fill(1); b.set([0xff, 0xfb, 0x90, 0xc0]); return b; };
const rendre = (b: BodyInit | null, type: string, n: number, status = 200) => new Response(b, { status, headers: { 'content-type': type, 'content-length': String(n) } });
const PAGE = '<!DOCTYPE html><html><body>Connexion au wifi de la gare</body></html>';
globalThis.fetch = (async (u: string, o: RequestInit = {}) => {
  vus.push(u);
  if (panne === 'coupe') throw new TypeError('Network request failed');
  if (panne === 'page' || pages.has(u)) return rendre(PAGE, 'text/html', PAGE.length);
  if (absents.has(u)) return rendre(PAGE, 'text/html', PAGE.length, 404);
  if (refuses.has(u)) return rendre(PAGE, 'text/html', PAGE.length, 503);
  const J = (x: unknown) => { const t = JSON.stringify(x); return rendre(t, 'application/json', t.length); };
  let m = /by_(chapter|ayah)\/(\d+)(?::(\d+))?/.exec(u);
  if (m) {
    const s = Number(m[2]), vs = m[3] ? [Number(m[3])] : Array.from({ length: H.SOURATES[s - 1].versets }, (_, i) => i + 1);
    return J({ audio_files: vs.map((v) => ({ verse_key: `${s}:${v}`, url: `X/${s}_${v}.mp3`, segments: [[0, 1, 0, 100 * v], [1, 2, 100 * v, 300 * v]] })) });
  }
  m = /audio_files\?chapter=(\d+)/.exec(u);
  if (m) return J({ audio_files: [{ audio_url: `https://download.quranicaudio.com/quran/d//${m[1]}.mp3`, verse_timings: [1, 2, 3, 4].map((v) => ({ verse_key: `${m![1]}:${v}`, timestamp_from: v * 1000, timestamp_to: v * 1000 + 900, segments: [[1, v * 1000, v * 1000 + 400], [2, v * 1000 + 400, v * 1000 + 900]] })) }] });
  if (u.includes('ayat_timing')) return J([0, 1, 2, 3, 4].map((v) => ({ ayah: v, start_time: v * 1000, end_time: v * 1000 + 900 })));
  const tout = son(u), debut = Number(/bytes=(\d+)-/.exec((o.headers as Record<string, string>)?.Range ?? '')?.[1] ?? 0);
  if (debut) portions.push(`${u} ${debut}`);
  if (o.method === 'HEAD') return rendre(null, 'audio/mpeg', tout.length);
  if (u !== lent || debut) return rendre(tout.slice(debut), 'audio/mpeg', tout.length - debut, debut ? 206 : 200);
  return rendre(new ReadableStream({ async start(c) {
    c.enqueue(tout.slice(0, 1500));
    const fin = await Promise.race([new Promise<'suite'>((ok) => { ouvrir = () => ok('suite'); }), new Promise<'coupe'>((ok) => o.signal!.addEventListener('abort', () => ok('coupe')))]);
    if (fin === 'coupe') c.error(new Error('aborted')); else { c.enqueue(tout.slice(1500)); c.close(); }
  } }), 'audio/mpeg', tout.length);
}) as typeof fetch;
const attendre = async (quoi: () => boolean, m: string) => { for (let i = 0; i < 400; i++) { if (quoi()) return; await new Promise((ok) => setTimeout(ok, 10)); } assert.fail(m); };
const etat = (e: string) => attendre(() => H.horsLigne().etat === e, `la file n'arrive pas à « ${e} » mais reste à « ${H.horsLigne().etat} »`);
const dossier = (r: { id: string }, ...x: (string | number)[]) => path.join(DOCUMENTS, 'sons', cleVoix(recitantDe(r.id)), ...x.map(String));
const fichiers = (d: string): string[] => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.join(x.parentPath, x.name)) : []);
const poids = (d: string) => fichiers(d).reduce((a, f) => a + fs.statSync(f).size, 0);
const fiche = () => JSON.parse(fs.readFileSync(path.join(DOCUMENTS, 'horsligne.json'), 'utf8'));

// ---- quels fichiers pour quelle portion, dans les deux numérotations
const somme = (l: { versets: number }[]) => l.reduce((a, x) => a + x.versets, 0), tout = { quoi: 'tout', n: 0 } as const;
const [qc, qdc, ea, mp3] = ['alafasy', 'dosari', 'muaiqly', 'luhaidan'].map((id) => recitantDe(id)), warsh = recitantDe('abdulbasit-warsh', 'warsh'), warshHafs = recitantDe('dosary-warsh', 'warsh');
assert.deepEqual([qc, qdc, ea, mp3].map((r) => [parVerset(r), H.sonsDe(r, 'hafs', tout).length, somme(H.sonsDe(r, 'hafs', tout))]), [[true, 6236, 6236], [false, 114, 6236], [true, 6236, 6236], [false, 114, 6236]]);
assert.equal(H.sonsDe(warsh, 'warsh', tout).length, NB_VERSETS_WARSH.reduce((a, n) => a + n, 0));
assert.equal(H.sonsDe(warshHafs, 'warsh', tout).length, 6236, 'cette voix Warsh garde les numéros de Hafs');
for (const [r, w] of [[qc, 'hafs'], [warsh, 'warsh'], [warshHafs, 'warsh']] as const) {
  const juz = Array.from({ length: 30 }, (_, i) => H.sonsDe(r, w, { quoi: 'juz', n: i + 1 })).flat();
  assert.deepEqual(juz, H.sonsDe(r, w, tout), `${r.nom} : les 30 juz font le Coran, sans trou ni doublon`);
}
assert.ok(H.sonsDe(warsh, 'warsh', tout).every((x) => x.poids > 0) && H.sonsDe(mp3, 'hafs', tout).every((x) => x.poids > 0));
assert.deepEqual(H.sonsDe(mp3, 'hafs', { quoi: 'juz', n: 1 }).map((x) => [x.s, x.v]), [[1, 0], [2, 0]]);
assert.deepEqual(H.sonsDe(mp3, 'hafs', { quoi: 'juz', n: 30 }, [112]).map((x) => x.s), Array.from({ length: 37 }, (_, i) => 78 + i).filter((s) => s !== 112));
const toutes = (['hafs', 'warsh'] as const).flatMap((w) => [...recitantsDe(w), ...autresRecitants(w)]);
assert.equal(new Set(toutes.map(cleVoix)).size, toutes.length, 'deux voix dans le même dossier');

// ---- un MP3 ou autre chose
const o = (...x: number[]) => Uint8Array.from([...x, ...Array(60).fill(0)]), texte = (t: string) => new TextEncoder().encode(t);
for (const b of [o(0x49, 0x44, 0x33, 3), o(0xff, 0xfb, 0x90, 0xc0), o(0xff, 0xf3, 0x40, 0xc0), o(0xff, 0xe3, 0x40, 0), Uint8Array.from([...Array(417).fill(0), 0xff, 0xfb, 0x90, 0xc0, 0])]) assert.ok(estMp3(b));
for (const b of [texte(PAGE), texte('{"error":"not found"}'), texte('\n\n<html>'), new Uint8Array(4096), new Uint8Array(0), o(0xff, 0xd8, 0xff, 0xe0), o(0xff, 0xfb, 0xf0, 0), texte('RIFF....WAVE')]) assert.ok(!estMp3(b));

// ---- téléphone ou réseau
await H.reprendreTelechargements();
assert.match((await versetAudio(qc, 112, 1, 2)).url, /^https:\/\/verses\.quran\.com\//);
const reseau = new Map<string, unknown>();
for (const r of [qc, qdc, ea, mp3]) for (let v = 1; v <= 4; v++) reseau.set(`${r.id}:${v}`, await versetAudio(r, 112, v, 2));
for (const r of [qc, qdc, ea, mp3]) {
  const e = await H.estimer(r, 'hafs', { quoi: 'sourate', n: 112 });
  await H.telecharger(r, 'hafs', { quoi: 'sourate', n: 112 }, e); await etat('repos');
  assert.equal(e.octets, fichiers(dossier(r, 112)).filter((f) => f.endsWith('.mp3')).reduce((a, f) => a + fs.statSync(f).size, 0), 'quatre fichiers, tous pesés : la taille annoncée est exacte');
  assert.equal(fichiers(dossier(r, 112)).filter((f) => f.endsWith('.mp3')).length, parVerset(r) ? 4 : 1);
  assert.equal((await H.estimer(r, 'hafs', { quoi: 'sourate', n: 112 })).manque, 0);
}
assert.ok(sortis.size === 1 && [...sortis][0].endsWith('/sons'));
panne = 'coupe'; vus = [];
for (const r of [qc, qdc, ea, mp3]) for (let v = 1; v <= 4; v++) {
  const x = await versetAudio(r, 112, v, 2), y = reseau.get(`${r.id}:${v}`) as typeof x;
  assert.ok(x.url.startsWith('file://') && fs.existsSync(new URL(x.url)), `${r.nom} 112:${v}`);
  assert.deepEqual({ ...x, url: 0 }, { ...y, url: 0 }, `${r.nom} 112:${v} : mêmes instants que sur le réseau`);
  assert.deepEqual((await pistesVerset(r, 112, v)).map((p) => p.url), [x.url]);
}
assert.equal((await versetAudio(qc, 112, 2, 2)).mots.length, 2, 'le mot seul marche sans réseau');
assert.deepEqual(vus, [], 'rien n’est demandé au réseau');
await assert.rejects(versetAudio(qc, 113, 1, 2), 'pas téléchargé : il faut le réseau');
panne = 'aucune';

// un verset Warsh lu par une voix numérotée comme Hafs : Al-Fatiha 1 et 2 de Hafs font un fichier chacun
await H.telecharger(warshHafs, 'warsh', { quoi: 'sourate', n: 1 }); await etat('repos');
for (let v = 1; v <= 7; v++) for (const p of await pistesVerset(warshHafs, 1, v)) assert.match(p.url, /^file:.*\/sons\/ea-warsh_warsh_ibrahim_aldosary_128kbps\/1\/\d\.mp3$/);

// ---- une page web n'est jamais gardée comme un son ; ce qui manque est dit, le reste arrive
const adresse = (s: number, v: number) => `https://everyayah.com/data/${ea.ea}/${String(s).padStart(3, '0')}${String(v).padStart(3, '0')}.mp3`;
pages.add(adresse(113, 2)); absents.add(adresse(113, 4)); refuses.add(adresse(113, 5)); vus = [];
await H.telecharger(ea, 'hafs', { quoi: 'sourate', n: 113 }); await etat('repos');
assert.deepEqual(fs.readdirSync(dossier(ea, 113)).sort(), ['1.mp3', '3.mp3']);
assert.deepEqual(H.horsLigne().lots.map((l) => [l.versetsFaits, l.versets, l.rates]), [[2, 5, 3]]);
assert.deepEqual([2, 4, 5].map((v) => vus.filter((u) => u === adresse(113, v)).length), [3, 1, 3], 'trois essais pour une page web ou un site en panne, un seul pour « introuvable »');
pages.clear(); absents.clear(); refuses.clear();
H.reprendre(); await etat('repos');
assert.equal(H.horsLigne().lots.length, 0); assert.equal(fs.readdirSync(dossier(ea, 113)).length, 5);
// wifi public : toutes les réponses sont sa page d'accueil. Rien n'est gardé, la file attend
panne = 'page';
await H.telecharger(mp3, 'hafs', { quoi: 'juz', n: 30 }); await etat('coupe');
assert.equal(fichiers(dossier(mp3)).filter((f) => f.endsWith('.mp3')).length, 1);
assert.equal((await H.estimer(mp3, 'hafs', { quoi: 'sourate', n: 2 })).octets, null, 'taille inconnue, pas celle de la page web');

// ---- réseau revenu : la file repart toute seule quand on rouvre l'app, et finit
panne = 'aucune'; AppState.passer('active'); await etat('repos');
assert.equal(H.horsLigne().lots.length, 0);
assert.equal(H.souratesGardees(cleVoix(mp3)).length, 37);

// ---- pause au milieu d'un fichier : la suite est demandée à partir de l'octet où il en était
lent = adresse(114, 3); portions = [];
await H.telecharger(ea, 'hafs', { quoi: 'sourate', n: 114 });
await attendre(() => ouvrir != null, 'le fichier lent n’a pas commencé');
await new Promise((ok) => setTimeout(ok, 50));
H.mettreEnPause(); await new Promise((ok) => setTimeout(ok, 50));
assert.equal(H.horsLigne().etat, 'pause'); assert.ok(fiche().pause); assert.ok(!fs.existsSync(dossier(ea, 114, '3.mp3')));
H.reprendre(); await etat('repos');
assert.deepEqual(portions, [`${lent} 1500`]);
assert.deepEqual(new Uint8Array(fs.readFileSync(dossier(ea, 114, '3.mp3'))), son(lent));

// ---- l'app est fermée en plein travail : au lancement suivant, seul ce qui manque est demandé
lent = adresse(36, 40); ouvrir = null;
const e36 = await H.estimer(ea, 'hafs', { quoi: 'sourate', n: 36 });
await H.telecharger(ea, 'hafs', { quoi: 'sourate', n: 36 }, e36);
await attendre(() => ouvrir != null && fs.readdirSync(dossier(ea, 36)).filter((f) => f.endsWith('.mp3')).length === 82, 'les 82 autres versets');
await attendre(() => H.horsLigne().lots[0].versetsFaits === 82, 'l’avancement');
const enRoute = H.horsLigne().lots[0], dejaVus = vus.length;
await H.telecharger(ea, 'hafs', { quoi: 'sourate', n: 36 }, e36);
assert.deepEqual([H.horsLigne().lots.length, vus.length], [1, dejaVus], 'demandée deux fois : une seule demande, rien de redemandé');
assert.ok(enRoute.total! > enRoute.octets && enRoute.octets > poids(dossier(ea, 36)), 'le morceau en route compte aussi');
fs.writeFileSync(dossier(ea, 36, '40.part'), 'morceau'); lent = ''; vus = [];
assert.deepEqual(fiche().demandes.map((d: { r: string; quoi: string; n: number }) => [d.r, d.quoi, d.n]), [[ea.id, 'sourate', 36]]);
const H2 = await import('../src/lib/horsligne.ts?lancement=2' as string) as typeof H;
await H2.reprendreTelechargements();
await attendre(() => H2.horsLigne().etat === 'repos' && !H2.horsLigne().lots.length, 'la reprise');
assert.deepEqual(vus, [adresse(36, 40)]);
assert.equal(fs.readdirSync(dossier(ea, 36)).length, 83, 'les 83 versets, et plus aucun morceau');

// ---- la place : ce que l'écran annonce est ce que le disque porte, avant et après une suppression
await H2.lireVoix();
const juste = (m: string) => assert.equal(H2.horsLigne().octets, poids(path.join(DOCUMENTS, 'sons')), m);
juste('après les téléchargements');
H2.supprimerSourate(cleVoix(qc), 112); juste('après une sourate'); assert.ok(!fs.existsSync(dossier(qc, 112)));
assert.match((await versetAudio(qc, 112, 1, 2)).url, /^https:/, 'supprimé : de nouveau par le réseau');
H2.supprimerSourate(cleVoix(mp3), 80); juste('après une sourate en un fichier');
H2.supprimerVoix(cleVoix(ea)); juste('après une voix'); assert.ok(!fs.existsSync(dossier(ea)));
// une sourate supprimée pendant que le juz arrive ne revient pas
lent = adresse(78, 2); ouvrir = null;
await H2.telecharger(ea, 'hafs', { quoi: 'juz', n: 30 });
await attendre(() => ouvrir != null, 'juz 30'); H2.supprimerSourate(cleVoix(ea), 78); lent = '';
await attendre(() => H2.horsLigne().etat === 'repos', 'juz 30 sans An-Naba');
assert.ok(!fs.existsSync(dossier(ea, 78))); assert.equal(H2.souratesGardees(cleVoix(ea)).length, 36); juste('après le juz');
// téléphone plein : refusé avant de commencer, ou arrêté en route sans rien perdre
const reste = Paths.availableDiskSpace;
Paths.availableDiskSpace = H2.MARGE + 1000;
await assert.rejects(H2.telecharger(qc, 'hafs', tout, { versets: 6236, manque: 6236, octets: 6e8, modele: [0, 1000] }), /Il faut environ 750 Mo libres/);
await H2.telecharger(qc, 'hafs', { quoi: 'sourate', n: 110 }, { versets: 3, manque: 3, octets: 900, modele: [0, 2000] });
await attendre(() => H2.horsLigne().etat === 'place', 'téléphone plein'); assert.equal(H2.horsLigne().lots.length, 1);
Paths.availableDiskSpace = reste;
H2.reprendre(); await attendre(() => H2.horsLigne().etat === 'repos', 'place revenue'); assert.equal(H2.horsLigne().lots.length, 0); juste('après la place revenue');
H2.toutSupprimerVoix(); assert.deepEqual([H2.horsLigne().octets, H2.horsLigne().voix.length, fs.existsSync(path.join(DOCUMENTS, 'sons'))], [0, 0, false]);
assert.deepEqual(['0 Mo', '0,1 Mo', '2,3 Mo', '640 Mo', '1,7 Go', '50 Go'], [0, 40000, 2.31e6, 640.2e6, 1.69e9, 50.04e9].map(H.enMo));

fs.rmSync(DOCUMENTS, { recursive: true });
console.log(`hors ligne ok (${toutes.length} voix, ${H.sonsDe(qc, 'hafs', tout).length} versets)`);
process.exit(0);   // la première app attend encore un son qui n'arrivera pas
