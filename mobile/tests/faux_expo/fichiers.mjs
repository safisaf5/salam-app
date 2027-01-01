// expo-file-system (SDK 58), la partie dont l'app se sert, sur le disque de l'ordinateur. Comme sur iOS, un fichier demandé
// n'est posé à sa place qu'une fois entier ; une pause garde ce qui est arrivé, et la suite est demandée à partir de là.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const DOCUMENTS = process.env.SALAM_DOCUMENTS ?? fs.mkdtempSync(path.join(os.tmpdir(), 'salam-'));
const chemin = (x) => (typeof x !== 'string' ? x.chemin : x.startsWith('file://') ? fileURLToPath(x) : x);
class Base {
  constructor(...x) { this.chemin = path.join(...x.map(chemin)); }
  get uri() { return pathToFileURL(this.chemin).href; }
  get name() { return path.basename(this.chemin); }
}
export class File extends Base {
  get exists() { return fs.existsSync(this.chemin) && fs.statSync(this.chemin).isFile(); }
  get size() { return this.exists ? fs.statSync(this.chemin).size : 0; }
  create() { fs.writeFileSync(this.chemin, '', { flag: 'wx' }); }
  writeSync(x) { fs.writeFileSync(this.chemin, x); }
  textSync() { return fs.readFileSync(this.chemin, 'utf8'); }
  delete() { fs.unlinkSync(this.chemin); }
  rename(nom) { const n = path.join(path.dirname(this.chemin), nom); fs.renameSync(this.chemin, n); this.chemin = n; }
  moveSync(f) { if (f.exists) throw new Error('existe déjà'); fs.renameSync(this.chemin, f.chemin); this.chemin = f.chemin; }
  open() { const d = fs.openSync(this.chemin, 'r'); return { readBytesSync: (n) => { const b = Buffer.alloc(n); return new Uint8Array(b.subarray(0, fs.readSync(d, b, 0, n))); }, close: () => fs.closeSync(d) }; }
  static createDownloadTask(url, f, options) { return new Tache(url, f, options); }
}
export class Directory extends Base {
  get exists() { return fs.existsSync(this.chemin) && fs.statSync(this.chemin).isDirectory(); }
  create(o) { fs.mkdirSync(this.chemin, { recursive: !!o?.intermediates }); }
  delete() { fs.rmSync(this.chemin, { recursive: true }); }
  list() { return fs.readdirSync(this.chemin, { withFileTypes: true }).map((x) => new (x.isDirectory() ? Directory : File)(this.chemin, x.name)); }
}
export const Paths = { document: new Directory(DOCUMENTS), cache: new Directory(DOCUMENTS, 'cache'), availableDiskSpace: 50e9 };
class Tache {
  etat = 'idle'; recus = []; n = 0; coupe = new AbortController();
  constructor(url, f, o) { Object.assign(this, { url, f, o }); }
  async suivre(debut) {
    this.etat = 'active'; this.coupe = new AbortController();
    try {
      const x = await fetch(this.url, { signal: this.coupe.signal, headers: debut ? { Range: `bytes=${debut}-` } : {} });
      if (!x.ok) throw new Error(`Unable to download a file: server returned HTTP ${x.status}`);
      if (x.status !== 206) { this.recus = []; this.n = 0; }
      const annonce = Number(x.headers.get('content-length')) || -1, total = annonce > 0 ? annonce + this.n : -1;
      for await (const b of x.body) { this.recus.push(b); this.n += b.length; this.o?.onProgress?.({ bytesWritten: this.n, totalBytes: total }); }
      fs.writeFileSync(this.f.chemin, Buffer.concat(this.recus));
      this.etat = 'completed';
      return this.f;
    } catch (e) {
      if (this.etat === 'pausing') { this.etat = 'paused'; return null; }
      this.etat = 'error'; throw e;
    }
  }
  downloadAsync() { if (this.etat !== 'idle') throw new Error(this.etat); return this.suivre(0); }
  async resumeAsync() { if (this.etat !== 'paused' || !this.n) throw new Error('No resume data available'); return this.suivre(this.n); }
  pause() { if (this.etat !== 'active') throw new Error(this.etat); this.etat = 'pausing'; this.coupe.abort(); }
  cancel() { this.etat = 'cancelled'; this.coupe.abort(); }
}
