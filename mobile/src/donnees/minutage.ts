// Où se trouve chaque mot dans le MP3 d'un verset. quran.com donne des entrées [de, à, début, fin] en millisecondes : les
// mots de « de » (compté depuis 0) à « à » exclu, donc parfois plusieurs mots d'un coup. Ce minutage est fait par une
// machine : dans 13 à 31 versets par récitant (comparé sur les 6 236 le 24.12.2026), il saute un mot, en compte un autre
// nombre que Salam (« بَعْدَ مَا » : un mot pour lui, deux ici) ou recule dans le temps. Il ne sert alors à rien :
// mieux vaut entendre tout le verset qu'un mauvais mot.

/** [début, fin] en secondes de chaque mot du verset (0 = premier) */
export type Minutage = [number, number][];

/** le minutage des nb mots d'un verset, ou [] si les entrées ne les couvrent pas exactement, dans l'ordre.
 *  Des mots minutés ensemble ont tous les mêmes instants. */
export function minutage(entrees: unknown, nb: number): Minutage {
  const mots: Minutage = [];
  let avant = 0;
  for (const e of Array.isArray(entrees) ? entrees : []) {
    const [de, a, debut, fin] = Array.isArray(e) ? e.map(Number) : [];   // certains récitants ont leurs nombres en texte
    if (de !== mots.length || !(a > de && a <= nb) || !(debut >= avant) || !Number.isFinite(fin)) return [];
    for (let k = de; k < a; k++) mots.push([debut / 1000, fin / 1000]);
    avant = debut;
  }
  return mots.length === nb ? mots : [];
}

const COURT = 0.12;                  // plus court, ce n'est pas un mot mais une erreur de minutage : ses voisins jouent aussi
const AVANT = 0.08, APRES = 0.12;    // le minutage est proche, pas exact

/** de quand à quand lire les mots de..a (0 = premier, a compris) ; null : pas de minutage, on lit tout le verset.
 *  fin null : jusqu'au bout du fichier. Le dernier mot d'un verset est souvent minuté trop court (jusqu'à 4 s). */
export function passage(mots: Minutage, de: number, a: number): { debut: number; fin: number | null } | null {
  const der = mots.length - 1;
  if (!(de >= 0 && de <= a && a <= der)) return null;
  while (mots[a][1] - mots[de][0] < COURT && (de > 0 || a < der)) { de = Math.max(0, de - 1); a = Math.min(der, a + 1); }
  if (mots[a][1] <= mots[de][0]) return null;
  return { debut: Math.max(0, mots[de][0] - AVANT), fin: mots[a][1] >= mots[der][1] ? null : mots[a][1] + APRES };
}
