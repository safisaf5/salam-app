// Archive .zip sans compression, écrite et relue morceau par morceau : des heures de voix ne tiennent pas en mémoire.
// Sans dépendance au téléphone (testable avec node) : on lui passe une poignée de fichier.
import { crc32 } from './zip.ts';

export interface Poignee { readBytesSync(n: number): Uint8Array; writeBytesSync(b: Uint8Array): void; offset: number | null; size: number | null }
export const MORCEAU = 1 << 20;
const MAX = 0xffffffff;                         // zip classique : 4 Go et 65 535 fichiers
const enc = new TextEncoder(), dec = new TextDecoder();

export class EcrireZip {
  private central: Uint8Array[] = []; private pos = 0; private n = 0;
  private f: Poignee;
  constructor(f: Poignee) { this.f = f; }
  private ecrire(b: Uint8Array) { this.f.writeBytesSync(b); this.pos += b.length; }

  /** ajoute un fichier ; lire() rend le morceau suivant, vide à la fin. pause : rend la main à l'écran entre deux morceaux */
  async ajouter(nom: string, taille: number, lire: () => Uint8Array, pause: () => Promise<void> = async () => {}) {
    if (this.pos + taille > MAX || this.n >= 65535) throw new Error('Trop d’enregistrements pour une seule archive (4 Go au plus).');
    const nb = enc.encode(nom), debut = this.pos;
    const tete = (crc: number, t: number) => {
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint32(14, crc, true); h.setUint32(18, t, true); h.setUint32(22, t, true); h.setUint16(26, nb.length, true);
      return new Uint8Array(h.buffer);
    };
    this.ecrire(tete(0, taille)); this.ecrire(nb);
    let crc = 0, t = 0;
    for (let b = lire(); b.length; b = lire()) { crc = crc32(b, crc); this.ecrire(b); t += b.length; await pause(); }
    // la somme n'est connue qu'à la fin : on revient l'écrire dans l'en-tête
    this.f.offset = debut; this.f.writeBytesSync(tete(crc, t)); this.f.offset = this.pos;
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, t, true); c.setUint32(24, t, true); c.setUint16(28, nb.length, true); c.setUint32(42, debut, true);
    this.central.push(new Uint8Array(c.buffer), nb); this.n++;
  }
  finir() {
    const debut = this.pos;
    for (const x of this.central) this.ecrire(x);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.n, true); e.setUint16(10, this.n, true);
    e.setUint32(12, this.pos - debut, true); e.setUint32(16, debut, true);
    this.ecrire(new Uint8Array(e.buffer));
  }
}

export interface Entree { nom: string; taille: number; debut: number; crc: number }
const vue = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const lireA = (f: Poignee, o: number, n: number) => { f.offset = o; const b = f.readBytesSync(n); if (b.length < n) throw new Error('Archive incomplète.'); return b; };

/** la table des matières ; refuse ce qui n'a pas été écrit par EcrireZip (compressé, abîmé) */
export function lireZip(f: Poignee): Entree[] {
  const taille = f.size ?? 0;
  if (taille < 22) throw new Error('Ce fichier n’est pas une archive de Salam.');
  const e = vue(lireA(f, taille - 22, 22));
  if (e.getUint32(0, true) !== 0x06054b50) throw new Error('Ce fichier n’est pas une archive de Salam, ou il est incomplet.');
  const n = e.getUint16(10, true), tc = e.getUint32(12, true), o = e.getUint32(16, true);
  if (o + tc > taille) throw new Error('Archive incomplète.');
  const c = lireA(f, o, tc), v = vue(c), out: Entree[] = [];
  for (let k = 0, i = 0; k < n; k++) {
    if (i + 46 > tc || v.getUint32(i, true) !== 0x02014b50 || v.getUint16(i + 10, true) !== 0) throw new Error('Ce fichier n’est pas une archive de Salam.');
    const ln = v.getUint16(i + 28, true);
    out.push({ nom: dec.decode(c.subarray(i + 46, i + 46 + ln)), taille: v.getUint32(i + 20, true), debut: v.getUint32(i + 42, true), crc: v.getUint32(i + 16, true) });
    i += 46 + ln + v.getUint16(i + 30, true) + v.getUint16(i + 32, true);
  }
  return out;
}

/** recopie une entrée morceau par morceau, et vérifie sa somme */
export async function extraire(f: Poignee, e: Entree, ecrire: (b: Uint8Array) => void, pause: () => Promise<void> = async () => {}) {
  const h = vue(lireA(f, e.debut, 30));
  let o = e.debut + 30 + h.getUint16(26, true) + h.getUint16(28, true), reste = e.taille, crc = 0;
  while (reste > 0) { const b = lireA(f, o, Math.min(MORCEAU, reste)); crc = crc32(b, crc); ecrire(b); o += b.length; reste -= b.length; await pause(); }
  if (crc !== e.crc) throw new Error(`Enregistrement abîmé : ${e.nom}`);
}
