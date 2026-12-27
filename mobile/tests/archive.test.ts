import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { EcrireZip, extraire, lireZip, MORCEAU, type Poignee } from '../src/lib/archive.ts';
class Mem implements Poignee {
  b = new Uint8Array(8 << 20); offset = 0; size = 0;
  readBytesSync(n: number) { const x = this.b.slice(this.offset, Math.min(this.size, this.offset + n)); this.offset += x.length; return x; }
  writeBytesSync(x: Uint8Array) { this.b.set(x, this.offset); this.offset += x.length; this.size = Math.max(this.size, this.offset); }
}
const f = new Mem(), z = new EcrireZip(f);
const gros = Uint8Array.from({ length: 2 * MORCEAU + 12345 }, (_, i) => (i * 31) & 255);
const lecteur = (x: Uint8Array) => { let o = 0; return () => { const b = x.subarray(o, o + MORCEAU); o += b.length; return b; }; };
await z.ajouter('coran-enregistre/hafs/1-1.wav', gros.length, lecteur(gros));
await z.ajouter('donnees.json', 7, lecteur(new TextEncoder().encode('{"é":1}')));
await z.ajouter('vide.wav', 0, lecteur(new Uint8Array(0)));
z.finir();
const l = lireZip(f);
assert.deepEqual(l.map((e) => [e.nom, e.taille]), [['coran-enregistre/hafs/1-1.wav', gros.length], ['donnees.json', 8], ['vide.wav', 0]]);
const out: Uint8Array[] = []; await extraire(f, l[0], (b) => out.push(b));
assert.ok(Buffer.concat(out).equals(Buffer.from(gros)));
// l'outil unzip du système la lit aussi
writeFileSync('/tmp/salam-archive.zip', f.b.subarray(0, f.size));
execFileSync('unzip', ['-tq', '/tmp/salam-archive.zip']);
// un son abîmé, une archive coupée, un autre fichier : refusés
f.b[l[0].debut + 500] ^= 1; await assert.rejects(extraire(f, l[0], () => {}), /abîmé/); f.b[l[0].debut + 500] ^= 1;
f.size -= 5; assert.throws(() => lireZip(f)); f.size = 10; assert.throws(() => lireZip(f), /pas une archive/);
console.log('archive ok');
