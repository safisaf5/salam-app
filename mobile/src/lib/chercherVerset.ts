// Recherche dans la liste du Coran : un verset (« 2:255 », « 2 255 »), une page (« page 50 ») ou des mots de la
// traduction. Sans dépendance au téléphone (testable avec node).

export const plat = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\-'’‘ʿʾ ]/g, '');
/** même chose en gardant les mots séparés, pour chercher dans la traduction */
const motsPlats = (x: string) => ` ${x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** « 2:255 », « 2.255 », « 2 255 » → le verset, s'il existe */
export function versetDemande(q: string, nbVersets: (s: number) => number): { s: number; v: number } | null {
  const m = /^\s*(\d{1,3})\s*[:.,\s/-]\s*(\d{1,3})\s*$/.exec(q);
  if (!m) return null;
  const s = +m[1], v = +m[2];
  return s >= 1 && s <= 114 && v >= 1 && v <= nbVersets(s) ? { s, v } : null;
}

/** « page 50 », « p. 50 » → 50 */
export function pageDemandee(q: string): number | null {
  const m = /^\s*p(?:age)?\.?\s*(\d{1,3})\s*$/i.exec(q);
  return m && +m[1] >= 1 && +m[1] <= 604 ? +m[1] : null;
}

export interface Trouve { s: number; v: number; texte: string }
const index = new WeakMap<string[][], string[][]>();
/** versets dont la traduction contient les mots cherchés, dans l'ordre (le dernier mot peut être incomplet) */
export function dansTraduction(q: string, traduction: string[][], max = 40): Trouve[] {
  const mots = motsPlats(q).trim();
  if (mots.length < 4) return [];
  let ix = index.get(traduction);
  if (!ix) { ix = traduction.map((s) => s.map(motsPlats)); index.set(traduction, ix); }
  const out: Trouve[] = [];
  for (let s = 0; s < ix.length; s++) for (let v = 0; v < ix[s].length; v++) {
    if (!ix[s][v].includes(` ${mots}`)) continue;
    out.push({ s: s + 1, v: v + 1, texte: traduction[s][v] });
    if (out.length >= max) return out;
  }
  return out;
}
