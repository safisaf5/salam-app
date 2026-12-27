// Audio de la session : morceaux 16 kHz reçus de Tilawa, rangés sur l'horloge de session (ms).

export const SR = 16000;

export interface Morceau { pcm: Float32Array; debutMs: number }

/** Recolle les morceaux en un seul signal, en respectant leurs instants de début. */
export function recoller(morceaux: Morceau[]): Float32Array {
  if (!morceaux.length) return new Float32Array(0);
  const fin = Math.max(...morceaux.map((m) => Math.round((m.debutMs * SR) / 1000) + m.pcm.length));
  const out = new Float32Array(fin);
  for (const m of morceaux) out.set(m.pcm, Math.round((m.debutMs * SR) / 1000));
  return out;
}

/** Extrait [debutMs, finMs[ du signal. */
export function extraire(signal: Float32Array, debutMs: number, finMs: number): Float32Array {
  const a = Math.max(0, Math.floor((debutMs * SR) / 1000));
  const b = Math.min(signal.length, Math.ceil((finMs * SR) / 1000));
  return signal.slice(a, Math.max(a, b));
}

/** WAV 16 kHz mono 16 bits, le format attendu par le service d'analyse. */
export function wav(pcm: Float32Array): Blob {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const ecrire = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  ecrire(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); ecrire(8, "WAVE");
  ecrire(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ecrire(36, "data"); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([buf], { type: "audio/wav" });
}
