// Mise en lignes des pages du Livre, sans rien mesurer à l'écran : la largeur de chaque mot est connue d'avance
// (scripts/largeurs_livre.py). À la taille « page entière », les 15 lignes du mushaf imprimé ; agrandi, les mêmes mots remis en
// lignes à la largeur de l'écran, page par page.
// Règle : le texte du Coran garde toujours les mêmes proportions. Une seule taille de lettres et un seul
// espace entre les mots, d'une ligne à l'autre et d'une page à l'autre ; on n'étire ni les lettres ni les espaces pour remplir
// la largeur. Une page dont une ligne dépasse l'écran (182 lignes sur 78 pages en couleurs, 264 sur 106 en Warsh) est remise en
// lignes : réduite, cette ligne avait jusqu'à un quart de moins que ses voisines.
// Hafs (polices QCF) : l'espace entre deux mots est déjà dans leurs glyphes, et toutes les lignes ont la même longueur. Jusqu'à
// la 1.2.9 l'app ajoutait un second espace : le texte était écarté, et 10 % plus petit que la largeur ne le permettait.

/** un mot (g : sa place dans tout le Coran) ou un numéro de verset (g < 0), et sa largeur en cadratins */
export interface Morceau { g: number; c: string; l: number }
export type LigneSource = { s: number } | { basmala: true } | { mots: Morceau[] };
export type LigneLivre = { s: number } | { basmala: true }
  /** taille des lettres et blanc entre deux mots, en points */
  | { mots: Morceau[]; f: number; blanc: number; centre: boolean };

export type Ecriture = 'v2' | 'v4' | 'warsh';
/** espace entre deux mots, et longueur d'une ligne de référence, en cadratins : elles fixent la taille des lettres de tout le
 *  mushaf. Presque toutes les lignes tiennent dans cette longueur (mesuré : 99 % en V2, 95 % en V4, 90 % en Warsh). */
export const MESURE: Record<Ecriture, { espace: number; ligne: number }> = {
  v2: { espace: 0.05, ligne: 16.3 }, v4: { espace: 0.05, ligne: 17.2 }, warsh: { espace: 0.2, ligne: 19.4 },
};

/** blanc entre ۞ et le mot qui le suit : les polices de page V2 n'ont pas d'espace */
export const ESPACE_RUB = 0.25;

export interface Reglage {
  ecriture: Ecriture;
  /** largeur disponible, en points */
  dispo: number;
  /** 1 : la page du mushaf telle quelle ; au-delà, lettres agrandies d'autant et lignes refaites */
  zoom: number;
  /** pages 1 et 2 : lignes courtes, centrées */
  centre?: boolean;
  /** taille au plus (pour que les 15 lignes tiennent en hauteur) */
  plafond?: number;
}

const longueur = (m: Morceau[], e: number) => m.reduce((n, x) => n + x.l, 0) + e * Math.max(0, m.length - 1);
const estTexte = (l: LigneSource): l is { mots: Morceau[] } => 'mots' in l;

/** taille des lettres : la même pour toutes les pages */
export const tailleLivre = (o: Reglage) => Math.min((o.dispo / MESURE[o.ecriture].ligne) * o.zoom, o.plafond ?? Infinity);

export function composer(lignes: LigneSource[], o: Reglage): LigneLivre[] {
  const f = tailleLivre(o), { espace } = MESURE[o.ecriture], W = o.dispo / f;
  const ligne = (mots: Morceau[], centre: boolean): LigneLivre => {
    const k = Math.min(f, o.dispo / longueur(mots, espace));
    return { mots, f: k, blanc: espace * k, centre };
  };
  // trois pour cent de trop se rattrapent sans se voir ; les pages 1 et 2, aux lignes courtes, ne sont jamais refaites
  if (o.zoom <= 1 && (o.centre || !lignes.some((l) => estTexte(l) && longueur(l.mots, espace) > W * 1.03))) return lignes.map((l) => (estTexte(l) ? ligne(l.mots, true) : l));

  const sortie: LigneLivre[] = [];
  /** un passage d'un seul tenant (jusqu'au titre suivant ou au bas de la page), coupé là où les lignes seront les plus égales */
  const couper = (m: Morceau[]) => {
    const n = m.length, somme = [0];
    for (const x of m) somme.push(somme[somme.length - 1] + x.l);
    const cout = [0, ...Array(n).fill(Infinity)], avant = Array(n + 1).fill(0);
    for (let b = 1; b <= n; b++) for (let a = b - 1; a >= 0; a--) {
      const long = somme[b] - somme[a] + espace * (b - a - 1);
      if (b - a > 1 && long > W) break;
      const manque = b === n ? 0 : Math.max(0, W - long);
      // un numéro de verset ne commence jamais une ligne : il ferme la précédente
      const c = cout[a] + manque * manque + (m[a].g < 0 && a > 0 ? 1e4 : 0);
      if (c < cout[b]) { cout[b] = c; avant[b] = a; }
    }
    const coupes: [number, number][] = [];
    for (let b = n; b > 0; b = avant[b]) coupes.unshift([avant[b], b]);
    for (const [a, b] of coupes) sortie.push(ligne(m.slice(a, b), !!o.centre || o.zoom <= 1));
  };
  let suite: Morceau[] = [];
  const vider = () => { if (suite.length) couper(suite); suite = []; };
  for (const l of lignes) { if (estTexte(l)) suite.push(...l.mots); else { vider(); sortie.push(l); } }
  vider();
  return sortie;
}

/** numéro de la ligne où se trouve le mot g (ou -1) */
export const ligneDe = (lignes: LigneLivre[], g: number) => lignes.findIndex((l) => 'mots' in l && l.mots.some((m) => m.g === g));

const V = '0123456789abcdefghijklmnopqrstuvwxyz';
/** la n-ième largeur d'une suite écrite sur deux signes en base 36, en cadratins */
export const largeurA = (t: string, n: number) => (V.indexOf(t[2 * n]) * 36 + V.indexOf(t[2 * n + 1])) / 100;
