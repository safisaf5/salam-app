// Les histoires du Coran, rangées par personnage. recits.json est déjà dans cet ordre : chaque groupe commence à un récit.
export interface Recit { id: string; titre: string; passages: [number, number, number][]; motif: string; texte: string[]; note?: string }
export const RECITS: Recit[] = require('./recits.json');

const DEBUTS: [string, string][] = [
  ['adam-khalife-noms', 'Adam'], ['idris-eleve', 'Idris et Nouh'], ['ad-houd-araf', '‘Ad et Thamoud'], ['ibrahim-astres', 'Ibrahim et ses fils'],
  ['lout-araf', 'Lout'], ['youssouf-reve', 'Youssouf'], ['ayyoub-source', 'Ayyoub et Chouaïb'], ['moussa-coffre-nil', 'Moussa'],
  ['ilyas-baal', 'Ilyas et Younous'], ['talout-roi', 'Daoud et Souleymane'], ['saba-digue', 'Saba et les Banou Israïl'], ['maryam-voeu-mihrab', 'Maryam et Issa'],
  ['caverne-fuite', 'La caverne et Dhoul-Qarnayn'], ['louqman-conseils', 'Autres récits'], ['parabole-feu-orage', 'Les paraboles'], ['revelation-hira', 'Au temps du Prophète ﷺ'],
];
// deux récits réunissent plusieurs personnages : ils vont avec celui qu'on y cherche
const AILLEURS: Record<string, string> = { 'femmes-nouh-lout': 'Lout', 'asiya-maryam-exemples': 'Maryam et Issa' };

export const GROUPES: { titre: string; recits: Recit[] }[] = (() => {
  const g = DEBUTS.map(([, titre]) => ({ titre, recits: [] as Recit[] }));
  let k = -1;
  for (const r of RECITS) {
    if (DEBUTS[k + 1]?.[0] === r.id) k++;
    (AILLEURS[r.id] ? g.find((x) => x.titre === AILLEURS[r.id])! : g[Math.max(0, k)]).recits.push(r);
  }
  return g;
})();
/** les récits d'une sourate, dans l'ordre de ses versets */
export const recitsDe = (s: number): { r: Recit; v: number; a: number }[] =>
  RECITS.flatMap((r) => r.passages.filter((p) => p[0] === s).map(([, v, a]) => ({ r, v, a }))).sort((x, y) => x.v - y.v || x.a - y.a);
