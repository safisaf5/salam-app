// La hauteur de la voix, 50 fois par seconde. Méthode YIN (de Cheveigné et Kawahara, 2002) en deux temps : on cherche la
// période sur le son réduit à 4 kHz, puis on l'affine sur le son à 16 kHz. Un quart de ton (50 cents) doit rester
// bien visible : l'erreur visée est de quelques cents. Le téléphone calcule en JavaScript, il faut donc peu d'opérations.
export const SR = 16000, PAS = 320;                 // 20 ms
const F = 1024, D = 4, FD = F / D;                  // fenêtre de 64 ms
const MIN_HZ = 65, MAX_HZ = 640;
const LMAX = Math.ceil(SR / D / MIN_HZ), LMIN = Math.floor(SR / D / MAX_HZ);
const LARGE = F + (LMAX + 2) * D;                   // échantillons lus pour une mesure
/** seuil de périodicité : au-dessus, ce n'est pas une note tenue (souffle, consonne, bruit) */
const SEUIL = 0.2, NET = 0.15;

/** hauteur en demi-tons MIDI (69 = la 440 Hz), 0 quand la voix ne tient pas de note ; clarte : 0 (net) à 1 ; force : niveau du son */
export interface Melodie { h: Float32Array; force: Float32Array }
export const enHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const enDemiTons = (hz: number) => 69 + 12 * Math.log2(hz / 440);

// filtre passe-bas avant de réduire à 4 kHz (sinus cardinal sur 33 points, fenêtre de Hann)
const FILTRE = (() => {
  const n = 33, f = new Float32Array(n); let s = 0;
  for (let i = 0; i < n; i++) {
    const x = i - 16, w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / (n + 1));
    s += f[i] = w * (x === 0 ? 1 : Math.sin((Math.PI * x) / 4.6) / ((Math.PI * x) / 4.6));
  }
  return f.map((v) => v / s);
})();
const petit = new Float32Array(LARGE / D + 1), ecart = new Float32Array(LMAX + 2), norme = new Float32Array(LMAX + 2);

/** la hauteur à l'échantillon o (début de la fenêtre), en demi-tons, ou 0 */
export function hauteur(x: Float32Array, o: number): number {
  if (o + LARGE + 17 > x.length) return 0;
  const np = LARGE / D;
  for (let i = 0; i < np; i++) {
    let s = 0; const c = o + i * D;
    for (let k = -16; k <= 16; k++) { const j = c + k; if (j >= 0) s += x[j] * FILTRE[k + 16]; }
    petit[i] = s;
  }
  let cumul = 0; norme[0] = 1; ecart[0] = 0;
  for (let l = 1; l <= LMAX + 1; l++) {
    let d = 0;
    for (let i = 0; i < FD; i++) { const v = petit[i] - petit[i + l]; d += v * v; }
    ecart[l] = d; cumul += d; norme[l] = cumul > 0 ? (d * l) / cumul : 1;
  }
  // premier creux assez net ; à défaut, le plus profond s'il passe le seuil
  let l = 0;
  for (let i = LMIN; i <= LMAX; i++) if (norme[i] < NET) { while (i < LMAX && norme[i + 1] < norme[i]) i++; l = i; break; }
  if (!l) { let m = SEUIL; for (let i = LMIN; i <= LMAX; i++) if (norme[i] < m) { m = norme[i]; l = i; } }
  if (!l) return 0;
  // affinage à 16 kHz autour de la période trouvée
  let mieux = -1, dm = Infinity; const a = Math.max(2, l * D - 5), b = l * D + 5; const v: number[] = [];
  for (let t = a; t <= b; t++) {
    let d = 0;
    for (let i = 0; i < F; i += 2) { const u = x[o + i] - x[o + i + t]; d += u * u; }
    v.push(d); if (d < dm) { dm = d; mieux = t; }
  }
  const k = mieux - a, p = v[k - 1], q = v[k + 1];
  const t = p !== undefined && q !== undefined && p + q > 2 * dm ? mieux + (0.5 * (p - q)) / (p - 2 * dm + q) : mieux;
  return enDemiTons(SR / t);
}

/** la mélodie au fil du son : le téléphone mesure pendant qu'on récite, il n'y a plus rien à attendre à la fin */
export class SuiviMelodie {
  readonly brut: number[] = []; readonly force: number[] = [];
  private tampon: Float32Array = new Float32Array(0); private o = 0;
  ajouter(bloc: Float32Array) {
    const garde = Math.max(0, this.o - 16), x = new Float32Array(this.tampon.length - garde + bloc.length);
    x.set(this.tampon.subarray(garde)); x.set(bloc, this.tampon.length - garde); this.o -= garde;
    for (; this.o + LARGE + 17 <= x.length; this.o += PAS) {
      let e = 0; for (let k = 0; k < F; k += 4) e += x[this.o + k] * x[this.o + k];
      const f = Math.sqrt(e / (F / 4));
      this.force.push(f); this.brut.push(f > 0.002 ? hauteur(x, this.o) : 0);
    }
    this.tampon = x;
  }
  /** la mélodie nettoyée : sans les sons trop faibles à côté du plus fort */
  finir(): Melodie {
    let fort = 0; for (const f of this.force) if (f > fort) fort = f;
    const plancher = Math.max(0.002, fort * 0.03);
    return { h: nettoyer(Float32Array.from(this.brut, (v, i) => (this.force[i] > plancher ? v : 0))), force: Float32Array.from(this.force) };
  }
}

/** toute la mélodie d'un enregistrement 16 kHz mono */
export function melodie(x: Float32Array): Melodie { const s = new SuiviMelodie(); s.ajouter(x); return s.finir(); }

/** retire les notes d'une ou deux mesures isolées et les sauts d'octave d'un instant */
export function nettoyer(h: Float32Array): Float32Array {
  const y = h.slice(), n = h.length;
  for (let i = 0; i < n; i++) {
    if (!h[i]) continue;
    const v: number[] = [];
    for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) if (h[k]) v.push(h[k]);
    if (v.length < 3) { y[i] = 0; continue; }
    v.sort((p, q) => p - q);
    const m = v[v.length >> 1], d = h[i] - m;
    if (Math.abs(d) > 9 && Math.abs(Math.abs(d) - 12) < 1.5) y[i] = h[i] - 12 * Math.sign(d);
    else if (Math.abs(d) > 5) y[i] = 0;
  }
  return y;
}

/** la note entendue à l'instant (médiane des 100 dernières millisecondes), 0 si la voix se tait */
export function hauteurVive(s: SuiviMelodie): number {
  const v = s.brut.slice(-5).filter((x) => x > 0).sort((a, b) => a - b);
  return v.length >= 3 ? v[v.length >> 1] : 0;
}

/** pour dessiner ou comparer : la mesure se trompe parfois d'une octave pendant un instant ; on la remet à côté de la voix qui l'entoure
 *  (1,2 s). La reconnaissance du maqam n'en a pas besoin, elle replie tout sur une octave. */
export function sansSautsOctave(h: Float32Array): Float32Array {
  const y = h.slice(), n = h.length;
  for (let i = 0; i < n; i++) {
    if (!(h[i] > 0)) continue;
    const v: number[] = [];
    for (let k = Math.max(0, i - 60); k <= Math.min(n - 1, i + 60); k += 3) if (h[k] > 0) v.push(h[k]);
    v.sort((a, b) => a - b);
    const d = h[i] - v[v.length >> 1];
    if (Math.abs(d) > 8.5) y[i] = h[i] - 12 * Math.sign(d);
  }
  return y;
}
