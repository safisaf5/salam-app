// Comment le texte du Coran s'écrit dans chaque police. Le texte lui-même (assets/coran) ne change jamais ; seules changent
// les conventions d'écriture, comparées mot à mot au texte publié par le Complexe du roi Fahd (audit du 01.01.2027 : en Hafs,
// 44 mots sur 77 405 s'écrivent encore autrement, tous pour la place d'une hamza).

/** Hafs, du texte de Tanzil à l'écriture du mushaf de Médine (polices du Complexe).
 *  soukoun U+0652 → U+06E1, zéro des lettres muettes U+06DF → U+0652 (sinon un ◌ s'affiche sur le و de أُو۟لَـٰٓئِكَ) ;
 *  alif suscrit : posé sur la lettre, sans trait d'allongement ;
 *  ل puis hamza sur un trait puis alif : ٱلۡأٓخِرَةِ (après une autre lettre, la hamza reste sur son trait : يَٰٓـَٔادَمُ) ;
 *  tanwin devant une lettre qui le cache : « ouvert » (U+0657, U+065E, U+0656 : même dessin que U+08F0 à U+08F2, et la police
 *  de secours V22 n'a que ceux-là) ; devant un ب : la voyelle seule et un petit mîm.
 *  Le petit mîm est au-dessus (U+06E2) avec ً et ٌ, au-dessous (U+06ED) avec ٍ ; Tanzil note l'inverse de ce que l'on attend. */
export const versQPC = (m: string) => m
  .replace(/\u0652/g, '\u06E1').replace(/\u06DF/g, '\u0652')
  .replace(/\u0640(?=[\u064B-\u0652\u06E1]*\u0670)/g, '')
  .replace(/(\u0644[\u064B-\u0652\u06E1]*)\u0640(?:\u064E\u0654|\u0654\u064E)\u0627/g, '$1\u0623\u0653')
  .replace(/\u06EB/g, '\u06EC')                                            // ishmam de تَأۡمَ۬نَّا (12:11)
  .replace(/\u064B\u06ED/g, '\u0657').replace(/\u064C\u06ED/g, '\u065E').replace(/\u064D\u06E2/g, '\u0656')
  .replace(/\u064B\u06E2/g, '\u064E\u06E2').replace(/\u064C\u06E2/g, '\u064F\u06E2').replace(/\u064D\u06ED/g, '\u0650\u06ED');

/** Hafs dans la police Amiri (widget, vidéo sans la police du Complexe) : tanwin « ouverts », sinon un petit mîm de trop s'affiche */
export const versAmiri = (m: string) => m
  .replace(/\u064B\u06ED/g, '\u08F0').replace(/\u064C\u06ED/g, '\u08F1').replace(/\u064D\u06E2/g, '\u08F2')
  .replace(/\u064B\u06E2/g, '\u064E\u06E2').replace(/\u064C\u06E2/g, '\u064F\u06E2').replace(/\u064D\u06ED/g, '\u0650\u06ED');

const V21: Record<string, string> = {
  '\u0870': '\u0627\u064E', '\u0872': '\u0627\u064F', '\u0873': '\u0627\u06DF', '\u0874': '\u0627\u0650', '\u0876': '\u0627\u06EC',
  '\u0879': '\u0627\u06EA', '\u0887': '\u06DF', '\u0888': '\u06DF', '\u08C9': '\u06E6',
  '\u08F0': '\u0657', '\u08F1': '\u065E', '\u08F2': '\u0656', '\u065C': '\u06EA', '\u06D1': '\u06E7',
  '\u0622': '\u0627\u0670',   // آ : alif et petit alif, sinon la lettre d'après se dessine mal (2:139 ءَآنتُمُۥ)
  '\u06DD': '',               // la V21 dessine elle-même le cercle autour des chiffres de fin de verset
};
/** Warsh, du texte de l'app (caractères Unicode 14, police 3.0 du Complexe) à l'écriture de la police de secours V21 : alif,
 *  voyelle, puis signe ; ٗ ٞ ٖ pour les tanwin. 77 409 mots sur 77 423 sont alors identiques au texte V21 du Complexe. */
export const versWarshV21 = (t: string) => t
  .replace(/\u0887(\u064E?)\u0627/g, '\u0627$1\u0887')               // le point se tape après l'alif et sa voyelle (21:98 اَ۟لِهَةٗ)
  .replace(/\u0878([\u064E\u064F\u0650]?)/g, '\u0627$1\u0887')      // ࡸ : alif, voyelle, point (2:39 اَ۟ذْكُرُواْ)
  .replace(/\u065C\u0640/g, '\u065C').replace(/\u0640(?=\u06EC)/g, '')   // pas de trait sous le point (2:6, 12:11)
  .replace(/\u0652\u06D1/g, '\u0652\u0640\u06D1')                 // le petit ya se pose sur un trait après un soukoun (25:49 لِّنُحْـِۧيَ)
  .replace(/\u0631\u0654\u0652/g, '\u0631\u064E\u0670\u0621\u0652')   // 2:71 فَادَّٰرَٰءْتُمْ, seul mot de ce genre
  .replace(/[\u0622\u0870\u0872-\u0874\u0876\u0879\u0887\u0888\u08C9\u08F0-\u08F2\u065C\u06D1\u06DD]/g, (c) => V21[c]);

const SIGNE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0887\u0888\u08C9-\u08FF]/;
/** lettres qui se lient à la suivante */
const LIANTE = /[\u0626\u0628\u062A-\u062E\u0633-\u063F\u0640-\u0647\u0649\u064A\u06BA\u06CC\u06D2]/;
const ALIF = /[\u0622\u0623\u0625\u0627\u0671\u0870-\u0882]/;
const derniere = (t: string) => { for (let i = t.length - 1; i >= 0; i--) if (!SIGNE.test(t[i])) return t[i]; return ''; };
const LIANT = '\u200D';

/** Android met en forme chaque morceau coloré d'un mot séparément : ses lettres se détachaient (37 000 mots en Hafs). On ne
 *  coupe donc jamais lam-alif, et un liant invisible de chaque côté d'une coupure garde aux lettres leur forme liée. */
export function lier<T extends { t: string }>(parts: T[]): T[] {
  const out: T[] = [];
  for (const p of parts) {
    const av = out[out.length - 1];
    if (av && derniere(av.t) === '\u0644' && ALIF.test(p.t[0] ?? '')) {
      // l'alif (et ses signes) reste avec son lam
      let k = 1; while (k < p.t.length && SIGNE.test(p.t[k])) k++;
      av.t += p.t.slice(0, k);
      if (k < p.t.length) out.push({ ...p, t: p.t.slice(k) });
    } else out.push({ ...p });
  }
  return out.map((p, i) => {
    const av = out[i - 1], ap = out[i + 1];
    const avant = !!av && LIANTE.test(derniere(av.t)) && !!p.t && !SIGNE.test(p.t[0]) && !/[\u0621 \u00A0]/.test(p.t[0]);
    const apres = !!ap && LIANTE.test(derniere(p.t)) && !!ap.t && !SIGNE.test(ap.t[0]) && !/[\u0621 \u00A0]/.test(ap.t[0]);
    return avant || apres ? { ...p, t: (avant ? LIANT : '') + p.t + (apres ? LIANT : '') } : p;
  });
}
