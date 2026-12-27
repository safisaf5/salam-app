// Les paroles de la prière qui ne sont pas du Coran : on les reconnaît pour ne pas les corriger, et pour suivre
// le déroulé (takbir, inclinaison, prosternation, salam). Écrites dans l'alphabet du modèle (voyelles brèves,
// lettres doublées pour la chadda, voyelles longues répétées), comparées une fois les répétitions resserrées.
import { distance } from './levenshtein.ts';
import { resserrer } from './recherche.ts';

export type Formule = 'takbir' | 'istiftah' | 'taawwudh' | 'amin' | 'tasmi' | 'tahmid' | 'ruku' | 'sujud' | 'jalsa' | 'salam' | 'tashahhud' | 'ibrahimiyya' | 'istighfar' | 'adhan';

export const FORMULES: Record<Formule, { nom: string; ph: string[] }> = {
  takbir: { nom: 'Allahu akbar', ph: ['ءَللَااهُءَكبَر', 'ءَللَااهُءَكبَرُ', 'للَااهُءَكبَر'] },
  istiftah: { nom: 'Subhanaka Allahumma', ph: ['سُبحَاانَكَللَااهُممَوَبِحَمدِكَوَتَبَاارَكَسمُكَ', 'سُبحَاانَكَللَااهُممَوَبِحَمدِك'] },
  taawwudh: { nom: 'Ta‘awwudh', ph: ['ءَعُۥۥذُبِللَااهِمِنَششَيطَاانِررَجِۦۦم'] },
  amin: { nom: 'Amine', ph: ['ءَاامِۦۦن', 'ءَامِۦۦن'] },
  tasmi: { nom: 'Sami‘a Allahu liman hamidah', ph: ['سَمِعَللَااهُلِمَنحَمِدَه', 'سَمِعَللَااهُلِمَنحَمِدَهۥ'] },
  tahmid: { nom: 'Rabbana wa lakal hamd', ph: ['رَببَنَاوَلَكَلحَمد', 'رَببَنَالَكَلحَمد', 'ءَللَااهُممَرَببَنَاوَلَكَلحَمد', 'رَببَنَاوَلَكَلحَمدُحَمدَنكَثِۦۦرَنطَييِبَنمُبَاارَكَنفِۦۦه'] },
  ruku: { nom: 'Subhana rabbiyal ‘adhim', ph: ['سُبحَاانَرَببِيَلعَظِۦۦم', 'سُبحَاانَرَببِيَلعَظِۦۦمِوَبِحَمدِه'] },
  sujud: { nom: 'Subhana rabbiyal a‘la', ph: ['سُبحَاانَرَببِيَلءَعلَاا', 'سُبحَاانَرَببِيَلءَعلَااوَبِحَمدِه'] },
  jalsa: { nom: 'Rabbi ighfir li', ph: ['رَببِغفِرلِۦۦ', 'رَببِغفِرلِۦۦرَببِغفِرلِۦۦ'] },
  salam: { nom: 'As-salamu ‘alaykum', ph: ['ءَسسَلَاامُعَلَيكُموَرَحمَتُللَااه', 'ءَسسَلَاامُعَلَيكُم', 'ءَسسَلَاامُعَلَيكُموَرَحمَتُللَااهِوَبَرَكَااتُه',
    // l'imam reprend souvent son souffle au milieu du salam : la deuxième moitié seule ressemble à Hud 11:73
    'وَرَحمَتُللَااهِوَبَرَكَااتُه', 'وَرَحمَتُللَااه'] },
  tashahhud: { nom: 'Tashahhud', ph: ['ءَتتَحِييَااتُلِللَااهِوَصصَلَوَااتُوَططَييِبَاات', 'ءَششهَدُءَنلَاائِلَااهَءِللَللَااه'] },
  ibrahimiyya: { nom: 'Salat ‘ala n-nabi', ph: ['ءَللَااهُممَصَللِعَلَاامُحَممَدِنوَعَلَااءَاالِمُحَممَد'] },
  istighfar: { nom: 'Astaghfirullah', ph: ['ءَستَغفِرُللَااهَرَببِۦۦوَءَتُۥۥبُءِلَيه', 'ءَستَغفِرُللَااه'] },
  adhan: { nom: 'Adhan / iqama', ph: ['حَييَعَلَصصَلَااه', 'حَييَعَلَلفَلَااح', 'قَدقَاامَتِصصَلَااه', 'ءَشهَدُءَننَمُحَممَدَررَسُۥۥلُللَااه'] },
};

const PRETES = Object.entries(FORMULES).map(([k, f]) => [k as Formule, f.ph.map(resserrer)] as const);

/** la formule la plus proche de ce qui a été entendu, si elle l'est assez ; une répétition (« subhana… » ×3) compte */
export function formule(entendu: string, seuil = 0.34): { f: Formule; ecart: number } | null {
  const q = resserrer(entendu);
  if (q.length < 4) return null;
  let meilleur: { f: Formule; ecart: number } | null = null;
  for (const [f, variantes] of PRETES) {
    for (const v of variantes) {
      // la formule seule, ou répétée autant de fois que la longueur entendue le laisse penser
      const fois = Math.max(1, Math.round(q.length / v.length));
      const cible = v.repeat(Math.min(fois, 3));
      const ecart = distance(q, cible) / Math.max(cible.length, q.length);
      if (!meilleur || ecart < meilleur.ecart) meilleur = { f, ecart };
    }
  }
  // une formule courte se confond vite avec un verset (« rabbana taqabbal » / « rabbana wa lakal hamd ») : seuil resserré
  const s = q.length < 14 ? Math.min(seuil, 0.25) : seuil;
  return meilleur && meilleur.ecart <= s ? meilleur : null;
}

/** place du premier mot de chaque sourate dans la liste de tout le Coran (1..114), [115] = la fin */
export function debutsSourates(mots: { mot: { verset: { s: number } } }[]): number[] {
  const d: number[] = [0];
  let s = 0;
  mots.forEach((m, i) => { while (s < m.mot.verset.s) d[++s] = i; });
  while (s < 115) d[++s] = mots.length;
  return d;
}

/** nombre de mots de la basmala en tête de la Fatiha : son verset 1 en Hafs, 0 en Warsh (elle n'y est pas un verset) */
export function motsBasmala(fatiha: { v: number; mot: { verset: { t: string[] } } }[]): number {
  return fatiha[0]?.mot.verset.t[0]?.startsWith('بِسْمِ') ? fatiha.filter((m) => m.v === 1).length : 0;
}

/** le passage [a, b) de la sourate s n'est que la basmala (dite à voix haute avant une sourate, au milieu d'une rak‘a) */
export const basmalaSeule = (s: number, b: number, basmala: number) => s === 1 && basmala > 0 && b <= basmala;

/** une rak‘a commence avec le début de la Fatiha, au-delà de la basmala, seulement si autre chose a été récité
 *  depuis la dernière Fatiha */
export const ouvreRakaa = (o: { priere: boolean; s: number; a: number; b: number; apresFatiha: boolean; basmala: number }) =>
  o.priere && o.s === 1 && o.a <= 4 && !basmalaSeule(o.s, o.b, o.basmala) && o.apresFatiha;
