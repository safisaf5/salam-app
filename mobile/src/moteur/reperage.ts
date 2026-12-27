// Où en est-on dans le Coran ? La question se pose au début d'une récitation, ou quand on saute ailleurs. Appelé pendant le
// souffle (toutes les 0,7 s) et à la fin : la page doit arriver au bon endroit sans attendre une respiration.
import { Patron } from './levenshtein.ts';
import { FORMULES } from './priere.ts';
import { chercher, choisir, PROCHE, resserrer, surMax, type Index } from './recherche.ts';
import type { Entendu } from './analyse.ts';

const TAAWWUDH = resserrer(FORMULES.taawwudh.ph[0]), BASMALA = resserrer('بِسمِللَااهِررَحمَاانِررَحِۦۦم');
const ECART_PREAMBULE = 0.3;

/** On commence par « a‘oudhou… » et la basmala, souvent d'un seul souffle avec le début de la sourate. Ils ne disent pas où
 *  l'on est, et brouillaient la recherche. Rend ce qui reste après eux (sons répétés resserrés).
 *  enCours : tout ce qui a été entendu n'est encore qu'un morceau de préambule. */
export function preambule(entendu: string): { reste: string; basmala: boolean; trouve: boolean; enCours: boolean } {
  let reste = resserrer(entendu), basmala = false, trouve = false;
  for (const p of [TAAWWUDH, BASMALA]) {
    const patron = new Patron(p);
    let m = { d: ECART_PREAMBULE * p.length, k: 0 };
    for (let k = 1; k <= Math.min(reste.length, Math.round(1.4 * p.length)); k++) {
      const d = patron.ajouter(reste[k - 1]);
      if (d < m.d) m = { d, k };
    }
    if (!m.k) continue;
    // la voyelle de liaison (« …r-rahimi l-hamdu ») appartient au préambule
    reste = reste.slice(m.k).replace(/^[َُِ]+/u, ''); trouve = true;
    if (p === BASMALA) basmala = true;
  }
  return { reste, basmala, trouve, enCours: debutDe(reste, trouve && !basmala ? [BASMALA] : trouve ? [] : [TAAWWUDH, BASMALA]) };
}

/** ce qui a été entendu après le préambule, avec ses certitudes et ses instants (null : pas de préambule, ou rien après) */
export function apresPreambule(x: Entendu): Entendu | null {
  const p = preambule(x.entendu);
  if (!p.trouve || p.reste.length < 4) return null;
  // où commence ce reste dans les sons d'origine, répétitions comprises
  const e = x.entendu;
  let i = 0, aPasser = resserrer(e).length - p.reste.length;
  while (i < e.length && (e[i] === e[i - 1] || aPasser-- > 0)) i++;
  return { ...x, entendu: e.slice(i), probs: x.probs.slice(i), temps: x.temps.slice(i) };
}

/** q ressemble-t-il au début d'un de ces textes, pas encore fini ? */
function debutDe(q: string, textes: string[]): boolean {
  if (!q.length) return true;
  const patron = new Patron(q);
  return textes.some((t) => {
    let d = q.length;
    patron.debut();
    for (const c of t) d = Math.min(d, patron.ajouter(c));
    return d <= 0.25 * q.length;
  });
}

/** a, b : mots de l'index, [a, b) ; q : ce qui a servi à le trouver ; attente : le souffle d'avant y est compté ;
 *  sansPreambule : a est le premier mot après la basmala */
export interface Lieu { d: number; a: number; b: number; suite: boolean; rivaux: number; q: string; attente: boolean; sansPreambule: boolean }

/** le passage le plus proche dans tout le Coran, ou null si rien ne ressemble assez.
 *  ici : où l'on est, ou la page que l'on regarde (préférés si le texte revient ailleurs) ;
 *  attente : le souffle d'avant, qui revenait à plusieurs endroits ;
 *  debuts : premiers mots de sourates. Donnés quand on ne sait pas encore où l'on est : si un seul des passages possibles
 *  ouvre une sourate, c'est lui (« al-hamdou lillahi rabbi l-‘alamin » : la Fatiha, pas la fin de 10:10) ;
 *  enRoute : le souffle n'est pas fini, son dernier mot est peut-être coupé (« qala la takh… » : 28:25 ou 50:28). Un passage
 *  ne l'emporte alors que s'il fait mieux que les autres d'au moins MARGE_EN_ROUTE sons ;
 *  basmala : elle vient d'être dite, une sourate commence sans doute ;
 *  page : les mots de la sourate affichée. En route, on ne la quitte pas si elle a un passage presque aussi ressemblant. */
const MARGE_EN_ROUTE = 2.5, MARGE_PAGE = 5, BONUS_BASMALA = 0.1;
export function reperer(ix: Index, entendu: string, o: { ici: number | null; attente?: string | null; debuts?: Set<number>; enRoute?: boolean; basmala?: boolean; page?: [number, number] }): Lieu | null {
  const essais: { q: string; attente: boolean; sansPreambule: boolean }[] = [];
  if (o.attente) essais.push({ q: o.attente + entendu, attente: true, sansPreambule: false });
  essais.push({ q: entendu, attente: false, sansPreambule: false });
  const p = o.debuts ? preambule(entendu) : null;
  if (p?.trouve && p.reste.length >= 6) essais.push({ q: p.reste, attente: false, sansPreambule: true });
  let meilleur: Lieu | null = null, note = Infinity;
  essais.forEach((e, rang) => {
    const { q } = e;
    const n0 = resserrer(q).length, basmala = o.basmala || p?.basmala;
    // « inna anzalnahou… » : 97:1, mais aussi 12:2 et 44:3 ; sans basmala, on attend quelques mots avant de parier sur un début
    const debuts = !o.enRoute || basmala || n0 >= 18 ? o.debuts : undefined;
    const brut = chercher(ix, q, 12), c = choisir(brut, o.ici, debuts, o.enRoute ? Math.max(PROCHE, MARGE_EN_ROUTE / n0) : PROCHE, basmala ? BONUS_BASMALA : 0);
    if (!c || c.d > surMax(q, c.suite)) return;
    // la basmala comptée dans le texte cherché : seulement si elle ouvre la Fatiha (sinon « bismillah… qoul » menait à 27:30), et
    // si la suite y ressemble aussi (« bismillah… al-qari‘a » n'est pas « bismillah… al-hamd »)
    if (p?.basmala && !e.sansPreambule && !e.attente && (!o.debuts!.has(c.a) || c.d * n0 > 2 + 0.2 * p.reste.length)) return;
    const page = o.page;
    if (o.enRoute && page && (c.a < page[0] || c.a >= page[1]) && brut.some(([d, a]) => a >= page[0] && a < page[1] && d <= c.d + MARGE_PAGE / n0)) c.rivaux++;
    // à ressemblance égale, le texte le plus long ; un passage unique plutôt qu'un passage qui revient ailleurs
    const n = c.d + 0.05 * rang + (c.rivaux ? 0.5 : 0);
    if (n < note) { note = n; meilleur = { ...c, ...e }; }
  });
  return meilleur;
}
