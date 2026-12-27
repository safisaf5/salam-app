// Port de service/salam_service/direct.py et de la découpe en souffles de direct.html : le micro est coupé à
// chaque respiration ; pendant le souffle on suit mot à mot, à la fin on corrige.
import type { Niveau } from './niveaux.ts';
import { Patron } from './levenshtein.ts';
import { commence, forme, type Coran, type Mot } from './coran.ts';
import { analyser, type Entendu, type MotAnalyse } from './analyse.ts';

const RECUL = 6, AVANCE = 3, LONGUEUR_MAX = 45;

/** ph : le mot dit seul ; debut, milieu, fin : tel qu'il sonne à cette place d'un souffle */
export interface MotSourate { v: number; i: number; mot: Mot; ph: string; debut: string; milieu: string; fin: string }

/** les mots de la sourate à la suite, avec leur son prononcé seul (comme _phonemes) */
export function sourate(coran: Coran, s: number): MotSourate[] {
  const out: MotSourate[] = [];
  for (const x of coran.versets) {
    if (x.s !== s) continue;
    x.t.forEach((_, k) => {
      const mot = { verset: x, k }, dit = (premier: boolean, dernier: boolean) => forme(mot, premier, dernier, false, false)[0];
      out.push({ v: x.v, i: k + 1, mot, ph: dit(true, true), debut: dit(true, false), milieu: dit(false, false), fin: dit(false, true) });
    });
  }
  return out;
}

/** _situer : le passage [a, b) qui ressemble le plus à ce qui a été entendu, autour de la position attendue p. Chaque passage est
 *  comparé mot à mot (un élève qui ne tient ni madd ni ghunna) et lié comme dans une phrase (« عَللَاامُلغُيُۥۥبڇ ») : le plus proche compte */
export function situer(tous: MotSourate[], p: number, entendu: string) {
  let meilleur = { d: 1e9, a: p, b: p + 1 };
  const max = 1.6 * entendu.length + 8, seul = new Patron(entendu), lie = new Patron(entendu), avant = lie.etat();
  for (let a = Math.max(0, p - RECUL); a < Math.min(tous.length, p + AVANCE + 1); a++) {
    let nSeuls = 0, nLies = 0;
    seul.debut(); lie.debut();
    for (let b = a + 1; b <= Math.min(tous.length, a + LONGUEUR_MAX); b++) {
      const w = tous[b - 1], fin = b === a + 1 ? w.ph : w.fin, suite = b === a + 1 ? w.debut : w.milieu;
      nSeuls += w.ph.length;
      if (Math.min(nSeuls, nLies + fin.length) > max) break;
      lie.garder(avant);
      const d = Math.min(seul.ajouter(w.ph), lie.ajouter(fin)) + 0.5 * Math.abs(a - p);
      if (d < meilleur.d) meilleur = { d, a, b };
      lie.reprendre(avant); lie.ajouter(suite); nLies += suite.length;
    }
  }
  return { a: meilleur.a, b: meilleur.b, ecart: meilleur.d / Math.max(entendu.length, 1) };
}

/** un souffle mal compris, juste avant un passage qui commence au mot fin : où commençait-il ? null s'il ne ressemble
 *  pas à ce qui précède (un bruit, une phrase dite à quelqu'un) */
export function justeAvant(tous: MotSourate[], fin: number, entendu: string): number | null {
  if (entendu.length < 8) return null;
  let m = { d: 0.5, a: -1 };
  const envers = (x: string) => x.split('').reverse().join(''), patron = new Patron(envers(entendu));   // on recule : tout se lit à l'envers
  // le souffle suivant a pu perdre son premier mot, ou deux : la fin cherchée a ce jeu-là
  for (let b = fin; b >= Math.max(1, fin - 2); b--) {
    let sons = 0;
    patron.debut();
    for (let a = b - 1; a >= Math.max(0, b - LONGUEUR_MAX); a--) {
      sons += tous[a].ph.length;
      if (sons > 1.6 * entendu.length + 8) break;
      const d = patron.ajouter(envers(tous[a].ph)) / Math.max(entendu.length, sons);
      if (d < m.d) m = { d, a };
    }
  }
  return m.a >= 0 ? m.a : null;
}

export interface MotCorrige extends MotAnalyse { verset: number; mot: number; place: number }
export type Souffle =
  | { reconnu: false; raison: string; entendu?: string }
  | { reconnu: true; a: number; b: number; mots: MotCorrige[]; suivant: number | null; entendu: string; ecart: number };

/** /suivi : jusqu'à quel mot le récitant est arrivé (pas de correction pendant le souffle) */
export function suivre(tous: MotSourate[], p: number, x: Entendu): { a: number; b: number } | null {
  if (x.entendu.length < 6) return null;
  const r = situer(tous, p, x.entendu);
  if (r.ecart > (r.a === p ? 0.6 : 0.45)) return null;
  return { a: r.a, b: r.b };
}

/** suivi d'un long souffle (récitation enchaînée, Tarawih) : seules les dernières secondes sont écoutées, et l'on
 *  cherche où elles finissent, juste avant ou après le dernier mot suivi (courant). Revenir en arrière coûte. */
export const FENETRE_SUIVI = 7;   // s
export function suivreFin(tous: MotSourate[], courant: number, x: Entendu): { a: number; b: number } | null {
  const e = x.entendu;
  if (e.length < 8) return null;
  let m = { d: 1e9, a: courant, b: courant };
  const patron = new Patron(e);
  for (let a = Math.max(0, courant - 24); a <= Math.min(tous.length - 1, courant + 2); a++) {
    let sons = 0;
    patron.debut();
    for (let b = a + 1; b <= Math.min(tous.length, a + LONGUEUR_MAX); b++) {
      sons += tous[b - 1].ph.length;
      if (sons > 1.4 * e.length + 6) break;
      const ecart = patron.ajouter(tous[b - 1].ph);
      if (sons < 0.6 * e.length) continue;
      const d = ecart + 0.6 * Math.max(0, courant - b) + 0.6 * Math.max(0, b - courant - 14);
      if (d < m.d) m = { d, a, b };
    }
  }
  return m.d / e.length <= 0.42 ? { a: m.a, b: m.b } : null;
}

/** /souffle : le souffle fini, situé puis corrigé mot à mot */
/** niveau : fixe, ou donné par la place du premier mot du passage (progression par passage) */
export function corriger(tous: MotSourate[], p: number, x: Entendu, duree: number,
  niveau: Niveau | 'strict' | 'apprenant' | ((a: number) => Niveau)): Souffle {
  if (x.entendu.length < 3) return { reconnu: false, raison: 'rien entendu' };
  const { a, b: b0, ecart } = situer(tous, p, x.entendu);
  if (ecart > (a === p ? 0.75 : 0.55)) return { reconnu: false, raison: 'passage non reconnu', entendu: x.entendu };
  // un mot à peine commencé au milieu d'un verset attend le souffle suivant ; le dernier mot du verset, lui, est jugé
  const fini = tous[b0 - 1], b = b0 - a > 1 && fini.i < fini.mot.verset.t.length && commence(tous.slice(a, b0).map((m) => m.mot), x.entendu) ? b0 - 1 : b0;
  const passage = tous.slice(a, b);
  const der = passage[passage.length - 1];
  const r = analyser(x, { mots: passage.map((m) => m.mot), apres: tous[b]?.mot, finDeVerset: der.i === der.mot.verset.t.length,
    niveau: typeof niveau === 'function' ? niveau(a) : niveau, duree });
  const mots: MotCorrige[] = [];
  for (const w of r.mots) {
    const k = w.index - 1;
    if (k >= 0 && k < passage.length) mots.push({ ...w, verset: passage[k].v, mot: passage[k].i, place: a + k });
  }
  return { reconnu: true, a, b, mots, suivant: b < tous.length ? b : null, entendu: r.entendu, ecart };
}

// ---------- découpe en souffles (direct.html) ----------
export const SR = 16000;
const PLANCHER_MIN = 0.0005;
const TRAME = 320, SILENCE_FIN = 0.45, AVANT_S = 0.3, MAX_SOUFFLE = 22, MIN_VOIX = 0.35;
export const PAS_SUIVI = 0.7;
export const PAS_REPERAGE = 0.45;

export interface Evenements {
  niveau?: (rms: number, parle: boolean) => void;
  suivi?: (audio: Float32Array) => void;      // pendant le souffle, toutes les 0,7 s de voix
  souffle?: (audio: Float32Array) => void;    // le souffle fini
}

/** reçoit l'audio 16 kHz par morceaux et découpe à chaque respiration */
export class Souffles {
  private reste = new Float32Array(0);
  private tampon: Float32Array[] = [];
  private avant: Float32Array[] = [];
  private parle = false; private silence = 0; private voix = 0; private plancher = 0.01; private crete = 0; private dernierSuivi = 0;
  sourdine = false;
  /** voix entre deux suivis (s) : plus court tant qu'on cherche où l'on est */
  pas = PAS_SUIVI;
  ev: Evenements;
  constructor(ev: Evenements) { this.ev = ev; }

  pousser(bloc: Float32Array) {
    const x = new Float32Array(this.reste.length + bloc.length);
    x.set(this.reste); x.set(bloc, this.reste.length);
    let i = 0;
    for (; i + TRAME <= x.length; i += TRAME) this.trame(x.subarray(i, i + TRAME));
    this.reste = x.slice(i);
  }

  /** fin de l'écoute : le souffle en cours part à la correction */
  finir() {
    if (this.parle && this.voix >= MIN_VOIX) this.ev.souffle?.(normaliser(concat(this.tampon)));
    // rien ne passe d'une écoute à la suivante (sinon le premier souffle commence par la fin de la précédente)
    this.parle = false; this.tampon = []; this.avant = []; this.reste = new Float32Array(0); this.silence = 0; this.voix = 0;
    this.crete = 0;
    this.plancher = 0.01;   // autre écoute, autre pièce : le bruit de fond se réapprend (il descend vite, remonte lentement)
  }

  private trame(x: Float32Array) {
    if (this.sourdine) { if (this.parle) { this.parle = false; this.tampon = []; } return; }
    let e = 0;
    for (let k = 0; k < x.length; k++) e += x[k] * x[k];
    e = Math.sqrt(e / x.length);
    // bruit de fond : une trame de silence numérique (zéros du micro au démarrage, d'une coupure audio) ne compte pas,
    // et il garde un minimum. Tombé à 0, il ne remontait plus (0 × 1,0015) : plus aucune pause n'était vue comme silence
    // et toute la récitation partait en souffles de 22 s.
    if (e > 1e-5) this.plancher = Math.max(PLANCHER_MIN, e < this.plancher ? 0.9 * this.plancher + 0.1 * e : this.plancher * 1.0015);
    // la voix doit dépasser nettement le bruit de fond. Dans le bruit (ventilateur, rue), 3,2 fois le fond, c'est
    // presque la voix elle-même : la fin douce des versets passait pour du silence et n'arrivait jamais au modèle.
    // Le seuil descend alors jusqu'à un quart du niveau de la voix, sans aller sous 1,5 fois le fond.
    this.crete = Math.max(e, this.crete * 0.9995);
    const seuil = Math.max(this.plancher * 1.5, Math.min(this.plancher * 3.2, this.crete * 0.25));
    const actif = e > Math.max(seuil, 0.0015);
    this.ev.niveau?.(e, this.parle);
    const copie = x.slice();
    if (!this.parle) {
      this.avant.push(copie);
      if (this.avant.length > (AVANT_S * SR) / TRAME) this.avant.shift();
      if (actif) { this.parle = true; this.tampon = this.avant; this.avant = []; this.silence = 0; this.voix = 0; this.dernierSuivi = 0; }
      return;
    }
    this.tampon.push(copie);
    if (actif) { this.silence = 0; this.voix += TRAME / SR; } else this.silence += TRAME / SR;
    const duree = (this.tampon.length * TRAME) / SR;
    if (duree - this.dernierSuivi >= this.pas && this.voix >= MIN_VOIX) {
      this.dernierSuivi = duree;
      this.ev.suivi?.(normaliser(concat(this.tampon)));
    }
    if (this.silence < SILENCE_FIN && duree >= MAX_SOUFFLE) {
      // récitation enchaînée (imam de Tarawih) : pas de vraie respiration avant 22 s. Couper net tomberait au
      // milieu d'un mot, faux des deux côtés ; on coupe au creux le plus calme des 4 dernières secondes (entre
      // deux mots) et la suite reste dans le souffle suivant.
      const n = this.tampon.length, de = Math.max(1, n - Math.round((4 * SR) / TRAME));
      const en = this.tampon.map((t) => { let e = 0; for (let k = 0; k < t.length; k += 4) e += t[k] * t[k]; return e; });
      let i = n, min = Infinity;
      for (let k = de; k < n - 2; k++) { const e = en[k - 1] + en[k] + en[k + 1]; if (e < min) { min = e; i = k; } }
      const garde = this.tampon.slice(0, i);
      this.tampon = this.tampon.slice(i);
      this.voix = (this.tampon.length * TRAME) / SR; this.dernierSuivi = 0;
      this.ev.souffle?.(normaliser(concat(garde)));
    } else if (this.silence >= SILENCE_FIN) {
      this.parle = false;
      const garde = this.tampon.slice(0, this.tampon.length - Math.round(((this.silence - 0.2) * SR) / TRAME));
      if (this.voix >= MIN_VOIX) this.ev.souffle?.(normaliser(concat(garde)));
      this.tampon = [];
    }
  }
}

function concat(xs: Float32Array[]): Float32Array {
  const n = xs.reduce((s, x) => s + x.length, 0), out = new Float32Array(n);
  let o = 0;
  for (const x of xs) { out.set(x, o); o += x.length; }
  return out;
}

/** micro faible : crête ramenée à 0,5 (gain ×40 au plus), comme la page web */
export function normaliser(x: Float32Array): Float32Array {
  let c = 0;
  for (let i = 0; i < x.length; i++) c = Math.max(c, Math.abs(x[i]));
  const g = c > 0 ? Math.min(40, 0.5 / c) : 1;
  if (g <= 1) return x;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * g;
  return y;
}

/** ramène un flux à 16 kHz (moyenne sur chaque pas) */
export class Reechantillonneur {
  private phase = 0;
  readonly source: number;
  constructor(source: number) { this.source = source; }
  convertir(bloc: Float32Array): Float32Array {
    const pas = this.source / SR;
    if (pas === 1) return bloc;
    const n = Math.max(0, Math.floor((bloc.length - this.phase) / pas)), y = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, Math.floor(this.phase + k * pas)), b = Math.min(bloc.length, Math.floor(this.phase + (k + 1) * pas));
      let s = 0;
      for (let j = a; j < b; j++) s += bloc[j];
      // micro sous 16 kHz (Bluetooth à 8 kHz) : pas d'échantillon dans ce pas, on prend le plus proche
      y[k] = b > a ? s / (b - a) : bloc[Math.min(bloc.length - 1, a)] ?? 0;
    }
    this.phase = this.phase + n * pas - bloc.length;
    return y;
  }
}
