// Une voix fredonnée, fabriquée par l'app : « aaa », sans instrument et sans parole. Un son riche en harmoniques (la gorge) passe dans
// trois résonances (la bouche). Les notes se lient comme dans une récitation, et une note longue tremble un peu.
const SR = 16000;
export interface Note { cents: number; duree: number }        // cents depuis la note de repos, secondes ; NaN : silence
const TABLE = (() => {                                        // une période de gorge : harmoniques de plus en plus faibles, sans repliement
  const n = 1024, t = new Float32Array(n + 1);
  for (let k = 1; k <= 20; k++) for (let i = 0; i <= n; i++) t[i] += Math.sin((2 * Math.PI * k * i) / n) / k ** 1.25;
  return t;
})();
const BOUCHE: [number, number, number][] = [[660, 90, 1], [1120, 110, 0.55], [2500, 170, 0.22]];   // hertz, largeur, force : un « a » ouvert

/** le son de ces notes ; repos : la note de repos en hertz */
export function fredonner(notes: Note[], repos: number): Float32Array {
  const total = notes.reduce((s, n) => s + n.duree, 0), N = Math.round((total + 0.15) * SR), y = new Float32Array(N);
  const f = BOUCHE.map(([hz, l, g]) => { const r = Math.exp((-Math.PI * l) / SR); return { a: 2 * r * Math.cos((2 * Math.PI * hz) / SR), b: -r * r, g: g * (1 - r), u: 0, v: 0 }; });
  let phase = 0, cents = notes.find((n) => !Number.isNaN(n.cents))?.cents ?? 0, volume = 0, i = 0, t = 0;
  let hz = repos;
  for (let q = 0; q < notes.length; q++) {
    const n = notes[q], muet = Number.isNaN(n.cents), fin = Math.round((t += n.duree) * SR), debut = i, dernier = q === notes.length - 1 || Number.isNaN(notes[q + 1]?.cents);
    for (; i < Math.min(fin, N); i++) {
      const d = (i - debut) / SR, reste = (fin - i) / SR;
      if (i % 32 === 0) {
        if (!muet) cents += (n.cents - cents) * 0.075;                                                  // glisse vers la note en 50 ms environ
        const trem = d > 0.45 ? Math.min(1, (d - 0.45) * 2.5) * 12 * Math.sin(2 * Math.PI * 5.2 * d) : 0;
        hz = repos * 2 ** ((cents + trem) / 1200);
      }
      const voulu = muet || (dernier && reste < 0.12) ? 0 : 1;
      volume += (voulu - volume) * (voulu ? 0.0012 : 0.0016);
      phase += hz / SR; if (phase >= 1) phase -= 1;
      const p = phase * 1024, k = p | 0, s = (TABLE[k] + (TABLE[k + 1] - TABLE[k]) * (p - k)) * volume;
      let o = 0.04 * s;
      for (const r of f) { const w = s + r.a * r.u + r.b * r.v; r.v = r.u; r.u = w; o += w * r.g; }
      y[i] = o;
    }
  }
  let fort = 0; for (const v of y) if (Math.abs(v) > fort) fort = Math.abs(v);
  if (fort > 0) for (let k = 0; k < N; k++) y[k] *= 0.6 / fort;
  return y;
}
