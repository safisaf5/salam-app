// WAV 16 kHz mono 16 bits dans le cache, pour réécouter un morceau de sa récitation.
import { Directory, File, Paths } from 'expo-file-system';

export function ecrireWav(pcm: Float32Array, nom: string, sr = 16000, dossier: Directory = Paths.cache): string {
  const buf = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(buf);
  const txt = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); txt(8, 'WAVE'); txt(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  const f = new File(dossier, nom);
  if (f.exists) f.delete();
  f.create();
  f.writeSync(new Uint8Array(buf));
  return f.uri;
}
