// Fait passer des clips dans Tilawa (Node) et écrit une ligne JSON par clip.
//   node eval/tilawa_runner.mjs entree.jsonl sortie.jsonl [--prononciation]
// Entrée : lignes {id, wav, sourate, de, a} (chemins relatifs à la racine du projet).
// Sortie : {id, fautes: [{classe, sourate, verset, mot, confiance}], temps_mots: [[verset, mot, ms]], duree_ms}
// temps_mots = premier instant où Tilawa a suivi chaque mot : sert à découper l'audio (erreurs fabriquées).
import { createTilawa, readWav } from "@tilawa/core/node";
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [entree, sortie, ...opts] = process.argv.slice(2);
const prononciation = opts.includes("--prononciation");
const clips = readFileSync(entree, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));

const tilawa = await createTilawa({ telemetry: false });
writeFileSync(sortie, "");
let n = 0;
for (const c of clips) {
  const session = tilawa.startMemorization(
    { surah: c.sourate, fromAyah: c.de, toAyah: c.a },
    { confirm: { after: "next-word" }, pronunciation: prononciation },
  );
  const temps = new Map();
  session.subscribe((e) => {
    if (e.type === "position" && (e.state === "locked" || e.state === "ambiguous") && e.observed[0]) {
      const w = e.observed[0].word;
      const k = `${w.ayah}:${w.word}`;
      if (!temps.has(k)) temps.set(k, [w.ayah, w.word, e.timeMs]);
    }
  });
  const { samples, sampleRate } = await readWav(resolve(RACINE, c.wav));
  for (let i = 0; i < samples.length; i += 4800) session.pushAudio(samples.subarray(i, i + 4800), sampleRate);
  await session.end();
  const fautes = session.mistakes().map((m) => ({
    classe: m.errorClass, sourate: m.location.surah, verset: m.location.ayah, mot: m.location.word,
    confiance: m.confidence ?? null,
  }));
  appendFileSync(sortie, JSON.stringify({ id: c.id, fautes, temps_mots: [...temps.values()],
    duree_ms: Math.round((samples.length / sampleRate) * 1000) }) + "\n");
  session.dispose?.();
  if (++n % 50 === 0) console.error(`${n}/${clips.length}`);
}
await tilawa.dispose();
console.error(`Tilawa : ${n} clips → ${sortie}`);
