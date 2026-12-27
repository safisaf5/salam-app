// Port de service/salam_service/recherche.py (chercher) : trouver tout seul où l'on récite, dans tout le Coran.
// On vote avec des tranches de 4 sons pour trouver les débuts plausibles, puis on mesure chacun de près.
import { Patron } from './levenshtein.ts';
import type { MotSourate } from './direct.ts';

// un passage qui partage moins de 30 % des tranches du meilleur n'est ni le bon ni un rival : on ne le mesure pas
const GRAMME = 4, TROP_FREQUENT = 4000, CANDIDATS = 40, PART_DU_MEILLEUR = 0.3;
export const SUR_MAX = 0.38;

/** écart toléré pour sauter ailleurs dans le Coran : un extrait très court ressemble toujours à quelque chose, il doit
 *  donc coller de près (« …sharri ma khalaq » mal entendu partait à 5:18). Sans effet sur la suite de ce qu'on récite. */
export const surMax = (entendu: string, suite: boolean) => {
  const n = resserrer(entendu).length;
  return suite || n >= 20 ? SUR_MAX : n >= 13 ? 0.3 : 0.22;
};

/** sons répétés ramenés à un seul : la longueur des madd et des ghunna ne doit pas peser sur la recherche */
export const resserrer = (ph: string) => ph.replace(/(.)\1+/gu, '$1');

/** ph : chaque mot comme il sonne à sa place dans le verset récité d'un trait (« lillahi rabbi l-‘alamin »), pause en fin de
 *  verset ; debut, fin : le même mot si l'on commence ou si l'on s'arrête dessus. Des mots dits un par un ressemblaient trop
 *  peu à une vraie récitation (écart de 0,17 pour 1:2 bien dit) et retardaient le repérage.
 *  motDe : pour chaque son du texte, le mot où il se trouve */
export interface Index { mots: MotSourate[]; ph: string[]; debut: string[]; fin: string[]; motDe: Int32Array; grammes: Map<string, number[]> }

export function indexer(mots: MotSourate[]): Index {
  const dernier = (m: MotSourate) => m.i === m.mot.verset.t.length;
  const ph = mots.map((m) => resserrer(m.i === 1 ? (dernier(m) ? m.ph : m.debut) : dernier(m) ? m.fin : m.milieu));
  const debut = mots.map((m, k) => (m.i === 1 ? ph[k] : resserrer(m.debut)));
  const fin = mots.map((m, k) => (dernier(m) ? ph[k] : resserrer(m.fin)));
  const texte = ph.join(''), motDe = new Int32Array(texte.length + 1);
  let n = 0;
  ph.forEach((x, k) => { for (let j = 0; j < x.length; j++) motDe[n++] = k; });
  motDe[n] = mots.length - 1;
  const grammes = new Map<string, number[]>();
  for (let p = 0; p + GRAMME <= texte.length; p++) {
    const g = texte.slice(p, p + GRAMME);
    const l = grammes.get(g);
    if (l) l.push(p); else grammes.set(g, [p]);
  }
  return { mots, ph, debut, fin, motDe, grammes };
}

/** meilleure fin b (exclue) d'un passage qui commence au mot a, et son écart moyen avec q (même sourate) */
export function mesurer(ix: Index, a: number, q: string, patron = new Patron(q), avant = patron.etat()): [number, number] {
  let meilleur: [number, number] = [9, a + 1];
  let sons = 0;
  patron.debut();
  const s = ix.mots[a].mot.verset.s;
  for (let b = a + 1; b <= Math.min(ix.mots.length, a + 60); b++) {
    if (ix.mots[b - 1].mot.verset.s !== s) break;
    const seul = b === a + 1, x = seul ? ix.debut[a] : ix.ph[b - 1], fin = seul ? resserrer(ix.mots[a].ph) : ix.fin[b - 1];
    sons += x.length;
    if (sons > 1.5 * q.length + 6) break;
    // on s'arrête sur ce mot, ou on continue
    if (fin !== x) patron.garder(avant);
    let d = patron.ajouter(fin);
    if (fin !== x) { patron.reprendre(avant); d = Math.min(d, patron.ajouter(x)); }
    d /= Math.max(q.length, 1);
    if (d < meilleur[0]) meilleur = [d, b];
  }
  return meilleur;
}

/** passages de tout le Coran les plus proches de ce qui a été entendu : [écart, a, b], le meilleur d'abord */
export function chercher(ix: Index, entendu: string, n = 8): [number, number, number][] {
  const q = resserrer(entendu);
  if (q.length < GRAMME + 2) return [];
  const votes = new Map<number, number>(), vu = new Int32Array(ix.mots.length).fill(-1);
  for (let j = 0; j + GRAMME <= q.length; j++) {
    const pos = ix.grammes.get(q.slice(j, j + GRAMME));
    if (!pos || pos.length > TROP_FREQUENT) continue;
    for (const p of pos) {
      const k = ix.motDe[Math.max(0, p - j)];
      if (vu[k] !== j) { vu[k] = j; votes.set(k, (votes.get(k) ?? 0) + 1); }
    }
  }
  const meilleurs = [...votes.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, CANDIDATS);
  const essais = new Set<number>(), assez = PART_DU_MEILLEUR * (meilleurs[0]?.[1] ?? 0);
  for (const [k, v] of meilleurs) if (v >= assez) { essais.add(k - 1); essais.add(k); essais.add(k + 1); }
  const res: [number, number, number][] = [], patron = new Patron(q), avant = patron.etat();
  for (const a of essais) {
    if (a < 0 || a >= ix.mots.length) continue;
    const [d, b] = mesurer(ix, a, q, patron, avant);
    res.push([d, a, b]);
  }
  res.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const out: [number, number, number][] = [];
  for (const r of res) {
    if (out.every((o) => Math.abs(r[1] - o[1]) > 2)) out.push(r);
    if (out.length >= n) break;
  }
  return out;
}

/** Choisir parmi les passages trouvés. Beaucoup de passages reviennent mot pour mot (« فبأي آلاء ربكما تكذبان »
 *  31 fois dans Ar-Rahman, des débuts de versets communs à plusieurs sourates…). On préfère ce qui suit
 *  l'endroit où l'on récitait (ici, place globale) ; sinon, si un autre endroit est presque aussi proche,
 *  le passage est ambigu : on n'y saute pas, on attend le souffle suivant pour départager.
 *  debuts : si un seul de ces passages ouvre une sourate, on le prend (voir reperage.ts).
 *  marge : deux passages sont départagés à partir de cet écart ; bonus : avance donnée aux débuts de sourates. */
export const PROCHE = 0.04;
export function choisir(res: [number, number, number][], ici: number | null, debuts?: Set<number>, marge = PROCHE, bonus = 0):
  { d: number; a: number; b: number; suite: boolean; rivaux: number } | null {
  if (!res.length) return null;
  const suite = (a: number) => ici != null && a >= ici - 10 && a <= ici + 120;
  const tries = res.map(([d, a, b]) => ({ d, a, b, suite: suite(a), score: d - (suite(a) ? 0.06 : 0) - (bonus && debuts?.has(a) ? bonus : 0) })).sort((x, y) => x.score - y.score);
  const g = tries[0];
  const autres = g.suite ? [] : tries.filter((c) => c !== g && c.score <= g.score + marge && Math.abs(c.a - g.a) > 2);
  if (debuts && autres.length) {
    const ouvre = [g, ...autres].filter((c) => debuts.has(c.a));
    if (ouvre.length === 1 && ouvre[0].score <= g.score + PROCHE) { const { d, a, b, suite } = ouvre[0]; return { d, a, b, suite, rivaux: 0 }; }
  }
  const rivaux = autres.length;
  return { d: g.d, a: g.a, b: g.b, suite: g.suite, rivaux };
}
