// Quel maqam cette récitation suit-elle ? On ne regarde que la mélodie (melodie.ts), jamais la voix ni les mots.
// Deux avis réunis : des portraits de chaque maqam (calculés ici) et un petit réseau (rouleau), appris par training/maqam_modele.py et
// maqam_reseau.py sur 478 récitations étiquetées. Sur des enregistrements jamais entendus : 91 % justes sur 30 à 60 s, 87 % sur 30 s,
// 72 % sur 15 s. En dessous d'une certitude de 0,5, l'app ne donne pas de nom : quand elle en donne un sur 30 s, il est juste 9 fois sur 10.
export type Maqam = 'Ajam' | 'Nahawand' | 'Kurd' | 'Hijaz' | 'Bayat' | 'Saba' | 'Seka' | 'Rast';
export interface ModeleMaqam { noms: string[]; notes: number[][][][]; passages: number[][][][]; biais: number[][] }
export const FPS = 50;
const B = 60, C = 5, D = 24;                          // cases par octave (20 cents), portraits de notes, cases des passages (50 cents)

export interface Segment { hauteur: number; duree: number; debut: number; fin: number }   // hauteur en demi-tons, le reste en mesures de 20 ms

const mediane = (h: ArrayLike<number>, a: number, b: number) => {
  const v: number[] = []; for (let i = a; i < b; i++) v.push(h[i]);
  v.sort((p, q) => p - q); const n = v.length;
  return n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2;
};

/** les notes tenues (la hauteur bouge de moins d'un quart de ton sur 100 ms) */
export function tenues(h: ArrayLike<number>): Uint8Array {
  const n = h.length, t = new Uint8Array(n);
  for (let i = 2; i < n - 2; i++) {
    let a = Infinity, b = -Infinity;
    for (let k = i - 2; k <= i + 2; k++) { if (h[k] < a) a = h[k]; if (h[k] > b) b = h[k]; }
    if (a > 0 && b - a < 0.5) t[i] = 1;
  }
  return t;
}

/** notes tenues d'au moins 80 ms */
export function segments(h: ArrayLike<number>, t = tenues(h)): Segment[] {
  const out: Segment[] = [], n = h.length;
  for (let i = 0; i < n;) {
    if (!t[i]) { i++; continue; }
    let j = i + 1;
    while (j < n && t[j] && Math.abs(h[j] - mediane(h, Math.max(i, j - 15), j)) < 0.6) j++;
    if (j - i >= 4) out.push({ hauteur: mediane(h, i, j), duree: j - i, debut: i, fin: j });
    i = j;
  }
  return out;
}

const normer = (x: Float64Array) => { let s = 0; for (const v of x) s += v; if (s > 0) for (let i = 0; i < x.length; i++) x[i] /= s; };

/** ce que le modèle regarde : cinq portraits de notes, et les passages d'une note à la suivante */
export function portrait(h: ArrayLike<number>): { notes: Float64Array[]; passages: Float64Array } {
  const n = h.length, t = tenues(h), fin = new Uint8Array(n);
  let der = -1;
  const marquer = (d: number) => { for (let k = Math.max(0, d - 45); k < d - 3; k++) fin[k] = 1; };
  for (let i = 0; i < n; i++) if (h[i] > 0) { if (der >= 0 && i - der > 20) marquer(der); der = i; }
  if (der >= 0 && n - der > 20) marquer(der);
  const notes = Array.from({ length: C }, () => new Float64Array(B));
  for (let c = 0; c < 3; c++) {
    const x = new Float64Array(B); let nb = 0;
    for (let i = 0; i < n; i++) {
      if (!(h[i] > 0) || (c > 0 && !t[i]) || (c > 1 && !fin[i])) continue;
      const v = (h[i] % 12) * (B / 12), a = Math.floor(v), f = v - a; nb++;
      x[a % B] += 1 - f; x[(a + 1) % B] += f;
    }
    if (nb < 5) continue;
    for (let b = 0; b < B; b++) notes[c][b] = (x[b] + 0.5 * (x[(b + B - 1) % B] + x[(b + 1) % B])) / 2;
    normer(notes[c]);
  }
  const seg = segments(h, t), T = new Float64Array(D * D);
  seg.forEach((s, k) => {
    const avant = seg[k - 1], bosse = (x: Float64Array) => {
      for (let b = 0; b < B; b++) { const d = ((((b - (s.hauteur % 12) * (B / 12) + B / 2) % B) + B) % B) - B / 2; x[b] += Math.exp(-0.5 * (d / 1.5) ** 2) * Math.sqrt(Math.min(s.duree, 50)); }
    };
    if (k === seg.length - 1 || seg[k + 1].debut - s.fin > 20) bosse(notes[3]);
    if (!avant || s.debut - avant.fin > 20) bosse(notes[4]);
    if (avant && s.debut - avant.fin <= 20) {
      const a = (avant.hauteur % 12) * D / 12, b = (s.hauteur % 12) * D / 12, w = Math.sqrt(Math.min(avant.duree, s.duree, 25));
      const ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
      T[(ia % D) * D + (ib % D)] += w * (1 - fa) * (1 - fb); T[(ia % D) * D + ((ib + 1) % D)] += w * (1 - fa) * fb;
      T[((ia + 1) % D) * D + (ib % D)] += w * fa * (1 - fb); T[((ia + 1) % D) * D + ((ib + 1) % D)] += w * fa * fb;
    }
  });
  normer(notes[3]); normer(notes[4]); normer(T);
  return { notes, passages: T };
}

export interface Reponse {
  /** du plus probable au moins probable, somme 1 */
  ordre: { nom: Maqam; p: number }[];
  /** note de repos pour chaque maqam, en demi-tons dans l'octave (0 à 12) */
  repos: Record<string, number>;
  /** secondes de voix entendues */
  voix: number;
}
const logSomme = (v: number[]) => { const m = Math.max(...v); let s = 0; for (const x of v) s += Math.exp(x - m); return m + Math.log(s); };

/** le maqam d'une mélodie (en demi-tons, 0 sans note), avec sa certitude */
export function reconnaitre(h: ArrayLike<number>, mod: ModeleMaqam): Reponse {
  const p = portrait(h);
  const cases: { c: number; b: number; v: number }[] = [], pas: { a: number; b: number; v: number }[] = [];
  p.notes.forEach((x, c) => x.forEach((v, b) => { if (v > 1e-6) cases.push({ c, b, v }); }));
  p.passages.forEach((v, i) => { if (v > 1e-6) pas.push({ a: Math.floor(i / D), b: i % D, v }); });
  const total: number[] = [], repos: Record<string, number> = {};
  mod.noms.forEach((nom, k) => {
    const parNote = new Array<number>(B).fill(-Infinity), tous: number[] = [];
    mod.notes[k].forEach((w, m) => {
      const q = new Float64Array(D + 1), wt = mod.passages[k][m];
      for (let t = 0; t < D; t++) { let s = 0; for (const { a, b, v } of pas) s += v * wt[(a - t + D) % D][(b - t + D) % D]; q[t] = s; }
      q[D] = q[0];
      for (let t = 0; t < B; t++) {
        let s = mod.biais[k][m]; for (const { c, b, v } of cases) s += v * w[c][(b - t + B) % B];
        const x = (t * D) / B, a = Math.floor(x); s += q[a] * (1 - (x - a)) + q[a + 1] * (x - a);
        tous.push(s); parNote[t] = parNote[t] === -Infinity ? s : logSomme([parNote[t], s]);
      }
    });
    total.push(logSomme(tous)); repos[nom] = (parNote.indexOf(Math.max(...parNote)) * 12) / B;
  });
  const z = logSomme(total);
  let voix = 0; for (let i = 0; i < h.length; i++) if (h[i] > 0) voix++;
  return { ordre: mod.noms.map((nom, k) => ({ nom: nom as Maqam, p: Math.exp(total[k] - z) })).sort((a, b) => b.p - a.p), repos, voix: voix / FPS };
}

/** ce que l'app ose dire : un nom, deux noms, ou rien */
export type Verdict = { sorte: 'court' } | { sorte: 'nom'; nom: Maqam } | { sorte: 'deux'; noms: [Maqam, Maqam] } | { sorte: 'doute' };
export const VOIX_MIN = 12, CERTAIN = 0.5;
export function verdict(r: Reponse): Verdict {
  const [a, b] = r.ordre;
  if (r.voix < VOIX_MIN) return { sorte: 'court' };
  if (a.p >= CERTAIN) return { sorte: 'nom', nom: a.nom };
  if (a.p + b.p >= 0.6) return { sorte: 'deux', noms: [a.nom, b.nom] };
  return { sorte: 'doute' };
}

// ---------- second avis : le petit réseau de neurones (training/maqam_reseau.py), qui suit la mélodie dans le temps ----------
/** la mélodie repliée sur une octave : trois plans (voix, notes tenues, fins de phrase) × temps (100 ms) × 60 hauteurs */
export function rouleau(h: ArrayLike<number>): { x: Float32Array; temps: number } {
  const n = h.length, T = Math.floor(n / 5), t = tenues(h), fin = new Uint8Array(n), x = new Float32Array(3 * T * B);
  let der = -1;
  const marquer = (d: number) => { for (let k = Math.max(0, d - 45); k < d - 3; k++) fin[k] = 1; };
  for (let i = 0; i < n; i++) if (h[i] > 0) { if (der >= 0 && i - der > 20) marquer(der); der = i; }
  if (der >= 0 && n - der > 20) marquer(der);
  for (let i = 0; i < T * 5; i++) {
    if (!(h[i] > 0)) continue;
    const p = (h[i] % 12) * (B / 12), a = Math.floor(p), f = p - a, q = Math.floor(i / 5) * B;
    for (let c = 0; c < 3; c++) {
      if ((c > 0 && !t[i]) || (c > 1 && !fin[i])) continue;
      x[c * T * B + q + (a % B)] += (1 - f) / 5; x[c * T * B + q + ((a + 1) % B)] += f / 5;
    }
  }
  return { x, temps: T };
}

/** les deux avis réunis ; scores : la sortie du réseau, dans l'ordre de noms */
export function reunir(r: Reponse, scores: ArrayLike<number>, noms: string[]): Reponse {
  const s = Array.from(scores), z = logSomme(s);
  const e = r.ordre.map((o) => ({ nom: o.nom, p: Math.exp((Math.log(o.p + 1e-3) + Math.log(Math.exp(s[noms.indexOf(o.nom)] - z) + 1e-3)) * 0.65) }));
  const t = e.reduce((a, o) => a + o.p, 0);
  return { ...r, ordre: e.map((o) => ({ nom: o.nom, p: o.p / t })).sort((a, b) => b.p - a.p) };
}
