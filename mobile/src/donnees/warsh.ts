// Numérotation Warsh (madani, 6214 versets) et Hafs (koufi, 6236) : correspondance mot par mot calculée par
// scripts/traduction_warsh.mjs. VERS_HAFS["s:v"] = [[premier mot Warsh, verset Hafs], …], absent si même numéro.
const VERS_HAFS: Record<string, [number, number][]> = require('./versets_warsh_hafs.json');
export const NB_VERSETS_WARSH: number[] = require('./nb_versets_warsh.json');

/** verset Hafs où tombe le mot `mot` (0 = premier) du verset Warsh s:v */
export function versetHafs(s: number, v: number, mot = 0): number {
  let h = v;
  for (const [k, x] of VERS_HAFS[`${s}:${v}`] ?? []) if (mot >= k) h = x;
  return h;
}

let inverse: Map<string, number> | null = null;
/** verset Warsh où commence le verset Hafs s:h */
export function versetWarsh(s: number, h: number): number {
  if (!inverse) {
    inverse = new Map();
    NB_VERSETS_WARSH.forEach((nb, i) => {
      for (let v = 1; v <= nb; v++) for (const [, x] of VERS_HAFS[`${i + 1}:${v}`] ?? [[0, v]]) {
        if (!inverse!.has(`${i + 1}:${x}`)) inverse!.set(`${i + 1}:${x}`, v);
      }
    });
  }
  return inverse.get(`${s}:${h}`) ?? Math.min(h, NB_VERSETS_WARSH[s - 1] ?? h);
}

/** tous les versets Hafs que couvre le verset Warsh s:v (un ou deux) */
export const versetsHafsDe = (s: number, v: number): number[] => (VERS_HAFS[`${s}:${v}`] ?? [[0, v]]).map(([, x]) => x);
/** les versets Warsh qui couvrent les versets Hafs de..a, en entier : un verset Hafs coupé en deux en Warsh (Fatiha 7)
 *  donne ses deux morceaux */
export function passageWarsh(s: number, de: number, a: number): { de: number; a: number } {
  const vs: number[] = [];
  for (let v = 1; v <= NB_VERSETS_WARSH[s - 1]; v++) if (versetsHafsDe(s, v).some((h) => h >= de && h <= a)) vs.push(v);
  return vs.length ? { de: vs[0], a: vs[vs.length - 1] } : { de: versetWarsh(s, de), a: versetWarsh(s, a) };
}
