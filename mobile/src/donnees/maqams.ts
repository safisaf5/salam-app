// Les huit maqams que l'app apprend à entendre, dans l'ordre des leçons. Les hauteurs sont en cents (100 = un demi-ton) depuis la
// note de repos. Elles suivent la gamme de chaque maqam (maqamworld.com), ajustée sur ce que chantent vraiment les récitateurs de
// Maqam478 : leurs notes tenues tombent à 135 et 275 cents en bayati, à 340 en rast, à 385 pour la quatrième note du saba.
import type { Maqam } from '../moteur/maqam';

/** [degré, temps] : 1 est la note de repos, 8 son octave, 0 et -1 les notes juste en dessous ; null : on respire */
export type Phrase = ([number, number] | null)[];
/** passages repérés par le modèle chez les récitants de l'app (deux avis d'accord, certitude d'au moins 0,96, sur le son de quran.com).
 *  Personne ne les a encore réécoutés. */
export interface Exemple { s: number; v1: number; v2: number; recitant: string }
export interface FicheMaqam {
  id: Maqam; nom: string; ar: string; cents: number[];
  resume: string; oreille: string; ambiance: string;
  /** degré à écouter : c'est lui qui distingue ce maqam des autres */
  cle: number;
  phrases: Phrase[]; exemples: Exemple[];
}

export const MAQAMS: FicheMaqam[] = [
  {
    id: 'Bayat', nom: 'Bayati', ar: 'بيات', cents: [0, 140, 285, 500, 700, 800, 1000], cle: 2,
    resume: 'Souvent le premier qu’on apprend. Dans la tradition égyptienne, on ouvre et on ferme volontiers la récitation avec lui.',
    oreille: 'La deuxième note est à trois quarts de ton du repos : plus haute qu’un demi-ton, plus basse qu’un ton.',
    ambiance: 'Calme, recueilli.',
    phrases: [
      [[1, 1], [2, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 2]],
      [[4, 1.5], [5, 0.5], [4, 1], [3, 1], [2, 1.5], [3, 0.5], [2, 1], [1, 2]],
      [[1, 1], [0, 0.5], [1, 1], [2, 1], [3, 1], [2, 1.5], [1, 2]],
    ],
    exemples: [{ s: 28, v1: 59, v2: 60, recitant: 'minshawy' }, { s: 5, v1: 35, v2: 36, recitant: 'abdulbasit' }],
  },
  {
    id: 'Rast', nom: 'Rast', ar: 'رست', cents: [0, 200, 345, 500, 700, 900, 1045], cle: 3,
    resume: 'Son nom veut dire « droit » en persan.',
    oreille: 'La troisième note tombe entre celle d’une gamme joyeuse et celle d’une gamme triste.',
    ambiance: 'Posé, assuré.',
    phrases: [
      [[1, 1], [2, 1], [3, 1.5], [4, 1], [3, 1], [2, 1], [1, 2]],
      [[5, 1.5], [4, 0.5], [3, 1.5], [2, 1], [3, 0.5], [2, 1], [1, 2]],
      [[1, 1], [0, 0.5], [1, 0.5], [2, 1], [3, 2], [2, 1], [1, 2]],
    ],
    exemples: [{ s: 67, v1: 11, v2: 13, recitant: 'husary' }, { s: 50, v1: 6, v2: 9, recitant: 'minshawy' }],
  },
  {
    id: 'Hijaz', nom: 'Hijaz', ar: 'حجاز', cents: [0, 110, 385, 500, 700, 800, 1000], cle: 3,
    resume: 'Il porte le nom de la région de La Mecque et de Médine. On le repère vite.',
    oreille: 'Entre la deuxième et la troisième note, il y a un grand saut : presque un ton et demi.',
    ambiance: 'Intense, nostalgique.',
    phrases: [
      [[1, 1], [2, 1], [3, 1.5], [4, 1], [3, 1], [2, 1], [1, 2]],
      [[5, 1.5], [4, 1], [3, 1], [2, 1.5], [3, 0.5], [2, 1], [1, 2]],
      [[4, 1], [3, 1], [4, 0.5], [3, 1], [2, 1.5], [1, 2]],
    ],
    exemples: [{ s: 19, v1: 1, v2: 5, recitant: 'alafasy' }, { s: 48, v1: 7, v2: 10, recitant: 'alafasy' }],
  },
  {
    id: 'Saba', nom: 'Saba', ar: 'صبا', cents: [0, 145, 285, 385, 700, 790, 1000], cle: 4,
    resume: 'Il commence comme le bayati, puis se resserre.',
    oreille: 'La quatrième note est très proche de la troisième. La mélodie monte sans jamais s’ouvrir.',
    ambiance: 'Triste, à fleur de peau.',
    phrases: [
      [[1, 1], [2, 1], [3, 1.5], [4, 1.5], [3, 1], [2, 1], [1, 2]],
      [[3, 1.5], [4, 1], [3, 1], [2, 1], [3, 1], [2, 1], [1, 2]],
      [[1, 0.5], [2, 1], [3, 2], [4, 1], [3, 0.5], [2, 1.5], [1, 2]],
    ],
    exemples: [{ s: 54, v1: 16, v2: 20, recitant: 'alafasy' }, { s: 92, v1: 10, v2: 17, recitant: 'abdulbasit' }],
  },
  {
    id: 'Nahawand', nom: 'Nahawand', ar: 'نهاوند', cents: [0, 200, 300, 500, 700, 800, 1000], cle: 3,
    resume: 'Proche de la gamme mineure de la musique occidentale. Il porte le nom d’une ville d’Iran.',
    oreille: 'Un ton entier, puis un demi-ton : la troisième note est basse, et il n’y a pas de quart de ton.',
    ambiance: 'Doux, ému.',
    phrases: [
      [[1, 1], [2, 1], [3, 1.5], [4, 1], [5, 1], [4, 0.5], [3, 1], [2, 1], [1, 2]],
      [[5, 2], [4, 1], [3, 1], [2, 1], [3, 0.5], [2, 1], [1, 2]],
      [[1, 1], [3, 1], [5, 1.5], [6, 0.5], [5, 1], [4, 0.5], [3, 1], [2, 0.5], [1, 2]],
    ],
    exemples: [{ s: 30, v1: 10, v2: 13, recitant: 'alafasy' }, { s: 19, v1: 83, v2: 86, recitant: 'husary' }],
  },
  {
    id: 'Seka', nom: 'Sika', ar: 'سيكاه', cents: [0, 145, 355, 460, 750, 850, 1050], cle: 3,
    resume: 'Les récitateurs chantent surtout la variante que les musiciens appellent « huzam ».',
    oreille: 'La note de repos est elle-même entre deux touches du piano : tout paraît posé un peu de côté.',
    ambiance: 'Tendre, lumineux.',
    phrases: [
      [[1, 1.5], [2, 0.5], [3, 2], [4, 0.5], [3, 1], [2, 1], [1, 2]],
      [[3, 2], [4, 1], [3, 1], [2, 1], [1, 1], [2, 0.5], [1, 2]],
      [[1, 1], [3, 1.5], [4, 0.5], [3, 1], [2, 1], [1, 1], [0, 0.5], [1, 2]],
    ],
    exemples: [{ s: 2, v1: 115, v2: 117, recitant: 'minshawy' }, { s: 24, v1: 24, v2: 26, recitant: 'abdulbasit' }],
  },
  {
    id: 'Kurd', nom: 'Kurd', ar: 'كرد', cents: [0, 90, 290, 495, 700, 795, 990], cle: 2,
    resume: 'Il ressemble au nahawand et au bayati. C’est avec eux qu’on le confond.',
    oreille: 'La deuxième note est collée à la note de repos : un demi-ton seulement.',
    ambiance: 'Grave, intérieur.',
    phrases: [
      [[1, 1], [2, 1], [3, 1], [4, 1.5], [3, 1], [2, 1.5], [1, 2]],
      [[4, 1.5], [3, 1], [2, 1], [1, 1], [2, 1], [1, 2]],
      [[5, 1], [4, 1], [3, 1], [2, 1.5], [3, 0.5], [2, 1], [1, 2]],
    ],
    exemples: [{ s: 114, v1: 1, v2: 6, recitant: 'alafasy' }, { s: 55, v1: 9, v2: 14, recitant: 'alafasy' }],
  },
  {
    id: 'Ajam', nom: 'Ajam', ar: 'عجم', cents: [0, 200, 390, 495, 700, 900, 1095], cle: 3,
    resume: 'La gamme majeure, celle de « do ré mi fa sol ».',
    oreille: 'La troisième note est haute et claire. Aucun quart de ton.',
    ambiance: 'Ouvert, joyeux.',
    phrases: [
      [[1, 1], [2, 1], [3, 1.5], [4, 0.5], [5, 2], [4, 0.5], [3, 1], [2, 1], [1, 2]],
      [[5, 1.5], [3, 1], [4, 0.5], [3, 1], [2, 1], [1, 2]],
      [[1, 1], [3, 1], [5, 2], [6, 0.5], [5, 1], [3, 1], [2, 0.5], [1, 2]],
    ],
    exemples: [{ s: 49, v1: 1, v2: 2, recitant: 'alafasy' }, { s: 26, v1: 1, v2: 5, recitant: 'alafasy' }],
  },
];
export const ficheDe = (id: string) => MAQAMS.find((m) => m.id === id) ?? MAQAMS[0];

/** hauteur d'un degré en cents depuis la note de repos (0 : juste en dessous, 8 : l'octave) */
export function centsDe(m: FicheMaqam, degre: number): number {
  const i = degre - 1, o = Math.floor(i / 7);
  return m.cents[i - o * 7] + 1200 * o;
}
export const GAMME: Phrase = [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1.5], null, [5, 1], [4, 1], [3, 1], [2, 1], [1, 2]];
