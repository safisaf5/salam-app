// Un zip « stored » (sans compression) : assez pour envoyer avis.json et les sons.
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(d: Uint8Array, avant = 0) { let c = ~avant; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 0xff] ^ (c >>> 8); return ~c >>> 0; }

export function zipper(fichiers: { nom: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const morceaux: Uint8Array[] = [], central: Uint8Array[] = [];
  let pos = 0;
  for (const f of fichiers) {
    const nom = enc.encode(f.nom), crc = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nom.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nom.length, true); c.setUint32(42, pos, true);
    morceaux.push(new Uint8Array(h.buffer), nom, f.data);
    central.push(new Uint8Array(c.buffer), nom);
    pos += 30 + nom.length + n;
  }
  const tailleC = central.reduce((s, x) => s + x.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleC, true); fin.setUint32(16, pos, true);
  const tout = [...morceaux, ...central, new Uint8Array(fin.buffer)];
  const out = new Uint8Array(tout.reduce((s, x) => s + x.length, 0));
  let o = 0; for (const x of tout) { out.set(x, o); o += x.length; }
  return out;
}
