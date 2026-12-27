// Appels au service d'analyse local (service/, proxifié sous /api par Vite).

export interface MotAnalyse {
  index: number;            // index du mot dans le verset, à partir de 1
  texte: string;
  ok: boolean;
  madd: { nom: string; entendu: string | number }[];
  remarques: string[];
  conseils?: string[];      // niveau apprenant : tajwid fin signalé sans marquer le mot faux
}

export type Niveau = "strict" | "apprenant";

export interface RemarqueWaqf { code: string; mot: number; message: string; certitude: string }

export async function sante(): Promise<boolean> {
  try {
    const r = await fetch("/api/sante");
    return r.ok;
  } catch {
    return false;
  }
}

export async function analyserSegment(
  audio: Blob, sourate: number, verset: number, motDebut: number, motFin: number, riwaya = "hafs",
  niveau: Niveau = "strict",
): Promise<MotAnalyse[]> {
  const f = new FormData();
  f.append("audio", audio, "segment.wav");
  f.append("sourate", String(sourate));
  f.append("verset", String(verset));
  f.append("mot_debut", String(motDebut));
  f.append("mot_fin", String(motFin));
  f.append("riwaya", riwaya);
  f.append("langue", "fr");
  f.append("niveau", niveau);
  const r = await fetch("/api/analyse", { method: "POST", body: f });
  if (!r.ok) throw new Error(`analyse ${sourate}:${verset} : ${r.status} ${await r.text()}`);
  return (await r.json()).mots;
}

export async function analyserWaqf(
  sourate: number, de: number, a: number, recite: [number, number][],
): Promise<RemarqueWaqf[]> {
  const r = await fetch("/api/waqf", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sourate, de, a, recite }),
  });
  if (!r.ok) throw new Error(`waqf : ${r.status}`);
  return (await r.json()).remarques;
}
