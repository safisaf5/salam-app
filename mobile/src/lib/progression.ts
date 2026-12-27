// Progression par niveaux : chaque passage (une sourate courte, ou une page d'une longue sourate) a son niveau, de 1
// (Mots) à 5 (Professeur). Un passage récité en entier sans faute à son niveau monte d'un niveau ; réussi au niveau
// Professeur, il est « maîtrisé ». Gardé sur le téléphone, une fiche par lecture (Hafs, Warsh).
import { ecrireJSON, lireJSON } from './stockage';
import { useSyncExternalStore } from 'react';
import type { MotSourate } from '../moteur/direct';
import type { Mushaf } from '../moteur/mushaf';
import type { Niveau } from '../moteur/niveaux';

export interface Unite { cle: string; a: number; b: number; nom: string }   // places [a, b) dans la sourate
interface Etat { niveau: Niveau; maitrise?: boolean; quand?: number }
type Fiche = Record<string, Etat>;

const fiches: Record<string, Fiche> = {};
const abonnes = new Set<() => void>();
let version = 0;
function lire(riwaya: string): Fiche {
  if (fiches[riwaya]) return fiches[riwaya];
  let f: Fiche = {};
  f = lireJSON<typeof f>(`progression-${riwaya}.json`) ?? f;
  return (fiches[riwaya] = f);
}
function ecrire(riwaya: string) {
  ecrireJSON(`progression-${riwaya}.json`, fiches[riwaya]);
  version++; abonnes.forEach((f) => f());
}

export const etatUnite = (riwaya: string, cle: string): Etat => lire(riwaya)[cle] ?? { niveau: 1 };
export const useVersionProgression = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => version);

/** passage réussi sans faute à son niveau : niveau suivant, ou maîtrisé au niveau 5 */
export function reussir(riwaya: string, cle: string): Etat {
  const f = lire(riwaya), e = f[cle] ?? { niveau: 1 };
  f[cle] = e.niveau < 5 ? { niveau: (e.niveau + 1) as Niveau, quand: Date.now() } : { niveau: 5, maitrise: true, quand: Date.now() };
  ecrire(riwaya);
  return f[cle];
}
export function remettreAZero(riwaya: string) { fiches[riwaya] = {}; ecrire(riwaya); }

// ---------- découpage en passages ----------
const cache = new Map<string, Unite[]>();
const MOTS_SOURATE_COURTE = 300, MOTS_BLOC = 150;

/** passages d'une sourate : la sourate entière si elle tient sur deux pages (Hafs) ou 300 mots ; sinon ses pages
 *  (Hafs, mushaf de Médine), ou des blocs d'environ 150 mots coupés en fin de verset (Warsh, sans découpage en pages) */
export function unites(s: number, mots: MotSourate[], mushaf: Mushaf | null): Unite[] {
  const cle0 = `${s}:${mushaf ? 'p' : 'b'}:${mots.length}`;
  const c = cache.get(cle0);
  if (c) return c;
  let out: Unite[] = [];
  const n = mots.length;
  if (mushaf) {
    const d = mushaf.debutSourate[s];
    const p1 = mushaf.pageDe(d), p2 = mushaf.pageDe(d + n - 1);
    if (p2 - p1 <= 1) out = [{ cle: `s${s}`, a: 0, b: n, nom: 'la sourate' }];
    else for (let p = p1; p <= p2; p++) {
      const [x, y] = mushaf.bornesPage(p);
      const a = Math.max(0, x - d), b = Math.min(n, y - d);
      if (b > a) out.push({ cle: `s${s}p${p}`, a, b, nom: `la page ${p}` });
    }
  } else if (n <= MOTS_SOURATE_COURTE) out = [{ cle: `s${s}`, a: 0, b: n, nom: 'la sourate' }];
  else {
    let a = 0;
    for (let k = 0; k < n; k++) {
      const finVerset = k === n - 1 || mots[k + 1].v !== mots[k].v;
      if (finVerset && (k + 1 - a >= MOTS_BLOC || k === n - 1)) {
        out.push({ cle: `s${s}v${mots[a].v}`, a, b: k + 1, nom: `les versets ${mots[a].v} à ${mots[k].v}` });
        a = k + 1;
      }
    }
  }
  cache.set(cle0, out);
  return out;
}

export const uniteDe = (us: Unite[], place: number) => us.find((u) => u.a <= place && place < u.b) ?? us[us.length - 1];
