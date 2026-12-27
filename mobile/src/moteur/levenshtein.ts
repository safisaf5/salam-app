// Distance d'édition et opcodes, à l'identique de python-Levenshtein (rapidfuzz) : le moteur aligne tout là-dessus.
// rapidfuzz retire le préfixe et le suffixe communs, puis remonte depuis la fin avec ses vecteurs de bits :
// suppression si D[i][j] - D[i-1][j] = 1 ; sinon on recule dans b, insertion si D[i][j] - D[i-1][j] = -1 ;
// sinon diagonale. Vérifié sur 5000 cas tirés du corpus (tests/levenshtein.test.ts).

export type Op = ['equal' | 'replace' | 'insert' | 'delete', number, number, number, number];
type EditOp = { t: 'replace' | 'insert' | 'delete'; s: number; d: number };

/** Un texte entendu q, comparé à un passage que l'on allonge mot après mot. ajouter(sons) rend la distance entre q et tout ce
 *  qui a été ajouté depuis le début : chaque son ne coûte qu'une fois, 32 sons de q à la fois (Myers 1999, Hyyrö 2003).
 *  Refaire la distance entière à chaque mot prenait 6 s dans Hermes pour situer un souffle de 25 mots dans le Coran. */
export class Patron {
  readonly n: number;
  d: number;
  private readonly blocs: number; private readonly dernier: number;
  private readonly masques = new Map<number, Int32Array>();
  private readonly vide: Int32Array;
  private readonly pv: Int32Array; private readonly mv: Int32Array;
  constructor(q: string) {
    this.n = q.length; this.d = q.length;
    this.blocs = Math.max(1, Math.ceil(q.length / 32));
    this.dernier = 1 << ((q.length - 1) & 31);
    this.vide = new Int32Array(this.blocs); this.pv = new Int32Array(this.blocs).fill(-1); this.mv = new Int32Array(this.blocs);
    for (let i = 0; i < q.length; i++) {
      const c = q.charCodeAt(i);
      let m = this.masques.get(c);
      if (!m) this.masques.set(c, (m = new Int32Array(this.blocs)));
      m[i >> 5] |= 1 << (i & 31);
    }
  }
  /** repart d'un passage vide */
  debut() { this.pv.fill(-1); this.mv.fill(0); this.d = this.n; }
  /** retient l'état dans x, ou y revient : pour essayer une fin de mot sans la garder */
  garder(x: Etat) { x.pv.set(this.pv); x.mv.set(this.mv); x.d = this.d; }
  reprendre(x: Etat) { this.pv.set(x.pv); this.mv.set(x.mv); this.d = x.d; }
  etat(): Etat { return { pv: this.pv.slice(), mv: this.mv.slice(), d: this.d }; }
  ajouter(sons: string): number {
    const { pv, mv, blocs, dernier } = this;
    let d = this.d;
    if (!this.n) return (this.d = d + sons.length);
    for (let j = 0; j < sons.length; j++) {
      const eq = this.masques.get(sons.charCodeAt(j)) ?? this.vide;
      let h = 1;                                    // première ligne : un son de plus du passage coûte 1
      for (let b = 0; b < blocs; b++) {
        const p = pv[b], m = mv[b], xv = eq[b] | m, e = h < 0 ? eq[b] | 1 : eq[b];
        const xh = ((((e & p) + p) | 0) ^ p) | e;
        let ph = m | ~(xh | p), mh = p & xh;
        const haut = b === blocs - 1 ? dernier : 1 << 31;
        const suite = ph & haut ? 1 : mh & haut ? -1 : 0;
        ph <<= 1; mh <<= 1;
        if (h < 0) mh |= 1; else if (h > 0) ph |= 1;
        pv[b] = mh | ~(xv | ph); mv[b] = ph & xv;
        h = suite;
      }
      d += h;
    }
    return (this.d = d);
  }
}
export interface Etat { pv: Int32Array; mv: Int32Array; d: number }

export function distance(a: string, b: string): number {
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let ea = a.length, eb = b.length;
  while (ea > p && eb > p && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  if (ea === p) return eb - p;
  if (eb === p) return ea - p;
  const s = a.slice(p, ea), t = b.slice(p, eb);
  return s.length < t.length ? new Patron(s).ajouter(t) : new Patron(t).ajouter(s);
}

function editops(a: string, b: string): EditOp[] {
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let ea = a.length, eb = b.length;
  while (ea > p && eb > p && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const s = a.slice(p, ea), t = b.slice(p, eb);
  const m = s.length, n = t.length;
  const W = n + 1;
  const D = new Int32Array((m + 1) * W);
  for (let j = 0; j <= n; j++) D[j] = j;
  for (let i = 1; i <= m; i++) {
    D[i * W] = i;
    for (let j = 1; j <= n; j++) {
      const x = D[(i - 1) * W + j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1);
      const y = D[(i - 1) * W + j] + 1, z = D[i * W + j - 1] + 1;
      D[i * W + j] = Math.min(x, y, z);
    }
  }
  const ops: EditOp[] = [];
  let i = m, j = n;
  while (i && j) {
    // i : position dans a (colonne du rapidfuzz), j : position dans b (ligne)
    if (D[i * W + j] - D[(i - 1) * W + j] === 1) { i--; ops.push({ t: 'delete', s: i + p, d: j + p }); continue; }
    j--;
    if (j > 0 && D[i * W + j] - D[(i - 1) * W + j] === -1) { ops.push({ t: 'insert', s: i + p, d: j + p }); continue; }
    i--;
    if (s[i] !== t[j]) ops.push({ t: 'replace', s: i + p, d: j + p });
  }
  while (i) { i--; ops.push({ t: 'delete', s: i + p, d: j + p }); }
  while (j) { j--; ops.push({ t: 'insert', s: i + p, d: j + p }); }
  return ops.reverse();
}

/** comme Levenshtein.opcodes : blocs equal / replace / insert / delete couvrant les deux chaînes */
export function opcodes(a: string, b: string): Op[] {
  const eo = editops(a, b);
  const out: Op[] = [];
  let sp = 0, dp = 0, k = 0;
  while (k < eo.length) {
    const e = eo[k];
    if (sp < e.s || dp < e.d) {
      out.push(['equal', sp, e.s, dp, e.d]);
      sp = e.s; dp = e.d;
    }
    const s0 = sp, d0 = dp, t = e.t;
    while (k < eo.length && eo[k].t === t && eo[k].s === sp && eo[k].d === dp) {
      if (t === 'replace') { sp++; dp++; } else if (t === 'delete') sp++; else dp++;
      k++;
    }
    out.push([t, s0, sp, d0, dp]);
  }
  if (sp < a.length || dp < b.length) out.push(['equal', sp, a.length, dp, b.length]);
  return out;
}
