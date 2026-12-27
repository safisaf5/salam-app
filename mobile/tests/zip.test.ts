import { zipper } from '../src/lib/zip.ts';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
const sortie = process.argv[2] ?? '/tmp/salam-zip-test.zip';
const son = new Uint8Array(70000).map((_, i) => (i * 37) & 0xff);
writeFileSync(sortie, zipper([{ nom: 'avis.json', data: new TextEncoder().encode('{"é":"ح"}') }, { nom: 'sons/a.wav', data: son }]));
const r = execSync(`unzip -t "${sortie}"`).toString();
if (!/No errors detected/.test(r)) throw new Error(r);
console.log('zip valide :', r.trim().split('\n').slice(-1)[0]);
