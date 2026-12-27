// « Aider Salam » : ce qu'on demande de lire. Deux sortes d'étapes :
//   lecture : un passage récité comme d'habitude, avec les fautes qui viennent toutes seules ;
//   exprès  : un verset court avec une faute choisie d'avance (on sait donc où elle est), seulement si la personne
//             a accepté. Aucune ne touche un nom d'Allah. L'écran décrit la faute, il n'écrit jamais un mot déformé.
// Références en Hafs ; en Warsh, seules les lectures sont proposées (les mots n'y tombent pas tous au même rang).
// Pas d'import du téléphone ici : testé avec node (tests/aider.test.ts).

/** mot : rang à partir de 1 ; type : code de core/salam/taxonomie.py, « aucune » pour une hésitation (pas une faute) */
export interface Consigne { mot: number; type: string; attendu: string; entendu: string; titre: string; texte: string }
export interface Etape { id: string; s: number; de: number; a: number; long?: boolean; consigne?: Consigne }

const lire = (s: number, de: number, a: number, long = false): Etape => ({ id: `l-${s}-${de}`, s, de, a, long });
export const LECTURES: Etape[] = [
  lire(1, 1, 7), lire(112, 1, 4), lire(113, 1, 5), lire(114, 1, 6), lire(108, 1, 3), lire(103, 1, 3), lire(110, 1, 3), lire(109, 1, 6),
  lire(105, 1, 5), lire(107, 1, 7), lire(97, 1, 5), lire(94, 1, 8), lire(95, 1, 8), lire(99, 1, 8), lire(93, 1, 11), lire(87, 1, 9),
  lire(2, 255, 255, true), lire(67, 1, 2, true), lire(2, 1, 5, true), lire(36, 1, 7, true), lire(18, 1, 3, true), lire(55, 1, 9, true), lire(2, 285, 285, true),
];

const expres = (nom: string, s: number, v: number, consigne: Consigne): Etape => ({ id: `f-${nom}`, s, de: v, a: v, consigne });
const NORMAL = 'Récite le reste normalement.';
const lettre = (nom: string, s: number, v: number, mot: number, attendu: string, entendu: string, son: string) =>
  expres(nom, s, v, { mot, type: 'lettre.substitution', attendu, entendu, titre: `Dis ${entendu} à la place de ${attendu}`, texte: `Dans le mot en couleur, ${son}. ${NORMAL}` });
export const EXPRES: Etape[] = [
  lettre('ha', 94, 1, 2, 'ح', 'ه', 'remplace le ح par un h léger, comme un simple souffle'),
  lettre('ayn', 103, 1, 1, 'ع', 'ء', 'remplace le ع par une simple hamza, comme un « a » net'),
  lettre('sad', 114, 5, 4, 'ص', 'س', 'remplace le ص par un s fin'),
  lettre('dad', 93, 1, 1, 'ض', 'د', 'remplace le ض par un d ordinaire'),
  lettre('ta', 108, 1, 2, 'ط', 'ت', 'remplace le ط par un t fin'),
  lettre('qaf', 113, 1, 4, 'ق', 'ك', 'remplace le ق par un k'),
  lettre('dhal', 110, 1, 1, 'ذ', 'ز', 'remplace le ذ par un z'),
  lettre('tha', 108, 1, 3, 'ث', 'س', 'remplace le ث par un s'),
  expres('voyelle', 106, 1, { mot: 2, type: 'voyelle.haraka', attendu: 'damma', entendu: 'fatha', titre: 'Change une voyelle', texte: `Dans le mot en couleur, dis « qa » au lieu de « qou » au début. ${NORMAL}` }),
  expres('chadda', 113, 4, { mot: 3, type: 'voyelle.chadda', attendu: 'فّ', entendu: 'ف', titre: 'Oublie la chadda du ف', texte: `Dans le mot en couleur, dis le ف une seule fois, sans le doubler. ${NORMAL}` }),
  expres('madd', 110, 1, { mot: 2, type: 'madd.court', attendu: 'madd muttasil', entendu: 'madd court', titre: 'Raccourcis le madd', texte: `Dans le mot en couleur, dis le « a » long très court, sans le prolonger. ${NORMAL}` }),
  expres('ghunna', 108, 1, { mot: 1, type: 'noun.ghunna', attendu: 'ghunna', entendu: 'noun sans ghunna', titre: 'Oublie la ghunna', texte: `Dans le mot en couleur, passe vite sur le ن, sans le faire durer dans le nez. ${NORMAL}` }),
  expres('qalqala', 97, 1, { mot: 5, type: 'qalqala', attendu: 'qalqala du د', entendu: 'د sans qalqala', titre: 'Oublie la qalqala', texte: `Dans le mot en couleur, ne fais pas rebondir le د. ${NORMAL}` }),
  expres('oubli', 114, 4, { mot: 4, type: 'mem.mot_oublie', attendu: 'mot récité', entendu: 'rien', titre: 'Oublie un mot', texte: 'Récite le verset, mais arrête-toi juste avant le mot en couleur.' }),
  expres('reprise', 97, 4, { mot: 2, type: 'aucune', attendu: '', entendu: 'mot répété', titre: 'Hésite et reprends', texte: 'Hésite sur le mot en couleur, répète-le, puis continue. Ce n’est pas une faute : l’app doit apprendre à ne pas la signaler.' }),
];

export type NiveauPersonne = 'debutant' | 'moyen' | 'avance';
/** deux lectures, une faute exprès, et ainsi de suite, pour ne pas lasser */
export function etapes(o: { niveau: NiveauPersonne; riwaya: 'hafs' | 'warsh'; expres: boolean }): Etape[] {
  const l = LECTURES.filter((x) => o.niveau !== 'debutant' || !x.long);
  const f = o.expres && o.riwaya === 'hafs' ? EXPRES : [];
  const out: Etape[] = [];
  let k = 0;
  l.forEach((x, i) => { out.push(x); if (i % 2 === 1 && k < f.length) out.push(f[k++]); });
  return [...out, ...f.slice(k)];
}

export type Defaut = 'court' | 'faible' | 'sature' | null;
/** défaut qui rendrait la prise inutilisable : on le dit, la personne choisit de refaire ou non */
export function controler(x: Float32Array, sr = 16000): { duree: number; crete: number; defaut: Defaut } {
  let crete = 0, haut = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > crete) crete = a; if (a > 0.985) haut++; }
  const duree = x.length / sr;
  return { duree, crete, defaut: duree < 1.2 ? 'court' : crete < 0.03 ? 'faible' : haut / Math.max(1, x.length) > 0.002 ? 'sature' : null };
}
