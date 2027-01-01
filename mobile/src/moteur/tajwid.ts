// Couleurs du tajwid, comme dans les mushafs colorés : les règles viennent du Coran phonétique précalculé
// (les mêmes qui servent à corriger). Chaque règle désigne une lettre du mot ; on colore cette lettre avec ses signes.
import { GENRES, type Verset } from './coran.ts';

export type Couleur = 'lazim' | 'wajib' | 'jaiz' | 'ghunna' | 'muet' | 'qalqala' | 'tafkhim';

/** teintes lisibles sur fond blanc, proches des mushafs tajwid de Dar al-Maarifah */
export const TEINTES: Record<Couleur, string> = {
  lazim: '#b0103a',    // madd de 6 temps
  wajib: '#e0218a',    // madd de 4 à 5 temps (muttasil)
  jaiz: '#f07c12',     // madd permis : munfasil, ou ʿarid en fin de verset
  ghunna: '#1a9e3a',   // ghunna, ikhfa, iqlab, idgham avec ghunna
  muet: '#a3a9b4',     // lettre qui ne se prononce pas
  qalqala: '#1fa0dc',  // qalqala
  tafkhim: '#3f48e6',  // lettre emphatique (pleine) : le bleu du mushaf coloré, plus vif que celui des mots justes
};
/** fond sombre : toutes les teintes s'éclaircissent pour rester lisibles */
export function teintesPour(sombre: boolean) {
  Object.assign(TEINTES, sombre ? NUIT : JOUR); MADD_DEUX.c = sombre ? '#d9c25a' : '#9a7400';
}
const JOUR = { ...TEINTES }, NUIT: typeof TEINTES = { lazim: '#ff6f73', wajib: '#ff8ecb', jaiz: '#ff9f45', ghunna: '#55cf7c', muet: '#8794ab', qalqala: '#57c6f7', tafkhim: '#9da8ff' };
/** le madd ordinaire de 2 temps : seul le mushaf coloré (Livre) le montre */
export const MADD_DEUX = { c: '#9a7400', nom: 'Madd de 2 temps' };

export const LEGENDE_WARSH: [Couleur, string][] = [
  ['lazim', 'Madd de 6 temps'], ['jaiz', 'Madd badal ou ʿarid : 2, 4 ou 6 temps'],
  ['ghunna', 'Ghunna, ikhfa, iqlab'], ['qalqala', 'Qalqala'], ['tafkhim', 'Lettre emphatique'], ['muet', 'Lettre muette'],
];
export const legendeDe = (riwaya: string) => (riwaya === 'warsh' ? LEGENDE_WARSH : LEGENDE);

export const LEGENDE: [Couleur, string][] = [
  ['lazim', 'Madd de 6 temps'], ['wajib', 'Madd de 4 à 5 temps'], ['jaiz', 'Madd de 2, 4 ou 6 temps'],
  ['ghunna', 'Ghunna, ikhfa, iqlab'], ['qalqala', 'Qalqala'], ['tafkhim', 'Lettre emphatique'], ['muet', 'Lettre muette'],
];

/** ce que la couleur veut dire, et ce qu'il faut faire en récitant (Hafs, voie de la Shatibiyya) */
export const EXPLICATIONS: Record<Couleur, { titre: string; regle: string; faire: string }> = {
  lazim: { titre: 'Madd lazim', regle: 'La lettre de prolongation est suivie d’une chadda ou d’un soukoun, ou c’est une lettre isolée en début de sourate (الٓمٓ).',
    faire: 'Prolonge 6 temps, toujours. Un temps, c’est le temps de plier un doigt.' },
  wajib: { titre: 'Madd muttasil', regle: 'La lettre de prolongation est suivie d’une hamza dans le même mot.',
    faire: 'Prolonge 4 ou 5 temps (jusqu’à 6 si tu t’arrêtes sur ce mot). Garde la même longueur dans toute ta récitation.' },
  jaiz: { titre: 'Madd permis', regle: 'Une lettre de prolongation suivie d’une hamza au mot suivant (munfasil), ou juste avant la dernière lettre du verset quand tu t’arrêtes (ʿarid).',
    faire: 'Munfasil : 4 ou 5 temps, la même longueur partout. ʿArid : 2, 4 ou 6 temps à l’arrêt ; 2 temps si tu enchaînes.' },
  tafkhim: { titre: 'Lettre emphatique', regle: 'Les lettres خ ص ض غ ط ق ظ sont toujours pleines ; le ر l’est avec fatha ou damma.',
    faire: 'Remplis la bouche : le dos de la langue monte, le son est grave. Les autres lettres restent fines.' },
  ghunna: { titre: 'Ghunna', regle: 'Un ن ou un م avec chadda, ou un ن sans voyelle (ou un tanwin) caché devant la lettre suivante (ikhfa) ou changé en م devant ب (iqlab).',
    faire: 'Fais passer le son par le nez pendant 2 temps, sans fermer complètement la bouche sur le ن.' },
  qalqala: { titre: 'Qalqala', regle: 'Une des lettres ق ط ب ج د sans voyelle.',
    faire: 'Fais rebondir la lettre : un petit écho net, sans ajouter de voyelle. Plus marqué quand tu t’arrêtes dessus.' },
  muet: { titre: 'Lettre muette', regle: 'Elle s’écrit mais ne se prononce pas : alif de liaison (ٱ) au milieu de la phrase, lettre marquée d’un petit rond, ou lettre fondue dans la suivante (idgham, ل de ٱل devant une lettre solaire).',
    faire: 'Ne la prononce pas : enchaîne directement sur la lettre suivante.' },
};

/** Warsh par al-Azraq : les madd et les lettres emphatiques ne suivent pas les mêmes règles */
export const EXPLICATIONS_WARSH: Record<Couleur, { titre: string; regle: string; faire: string }> = {
  ...EXPLICATIONS,
  lazim: { titre: 'Madd de 6 temps', regle: 'Lettre de prolongation suivie d’une hamza (dans le même mot ou au mot suivant), d’une chadda ou d’un soukoun.',
    faire: 'En Warsh, prolonge 6 temps, toujours. Un temps, c’est le temps de plier un doigt.' },
  jaiz: { titre: 'Madd badal ou ʿarid', regle: 'Une hamza juste avant la lettre de prolongation (badal : ءَامَنُوا), ou une prolongation juste avant la dernière lettre du verset quand tu t’arrêtes (ʿarid).',
    faire: 'Badal : 2, 4 ou 6 temps, la même longueur partout. ʿArid : 2, 4 ou 6 temps à l’arrêt ; 2 temps si tu enchaînes.' },
  tafkhim: { titre: 'Lettre emphatique', regle: 'Les lettres خ ص ض غ ط ق ظ sont toujours pleines. Le ر avec fatha ou damma l’est aussi, sauf après une kasra ou un ي sakin (en Warsh il devient fin). Le ل avec fatha devient plein après ص ط ظ.',
    faire: 'Remplis la bouche : le dos de la langue monte, le son est grave. Les autres lettres restent fines.' },
  muet: { titre: 'Lettre muette', regle: 'Elle s’écrit mais ne se prononce pas : alif de liaison au milieu de la phrase, alif marqué d’un petit rond, ou lettre fondue dans la suivante (idgham, ل de ال devant une lettre solaire).',
    faire: 'Ne la prononce pas : enchaîne directement sur la lettre suivante.' },
};
export const explicationsDe = (riwaya: string) => (riwaya === 'warsh' ? EXPLICATIONS_WARSH : EXPLICATIONS);

const MARQUE = /[ً-ٰٟۖ-ࣰۭ-ࣲ]/;
const SUKUN = /[ْۡ]/, SHADDA = 'ّ', MADDA = 'ٓ';
const TANWIN = /[\u064B-\u064D\u0656\u0657\u065E\u08F0-\u08F2\u06ED\u06E2]/;
const HAMZA = /[ءأإؤئٔ]/;
const QALQALA = 'قطبجد';
const base = (m: string) => m[0];

/** le mot découpé en morceaux (lettre + ses signes), chacun avec sa couleur de tajwid ou null.
 *  verset.p : règles du Coran phonétique (ghunna, ikhfa, iqlab, idgham, qalqala) ; les madd se lisent sur le signe ٓ. */
export function colorer(verset: Verset, k: number, texte: string): { t: string; c: Couleur | null }[] {
  const morceaux: { t: string; c: Couleur | null }[] = [];
  for (const ch of texte) {
    if (MARQUE.test(ch) && morceaux.length) morceaux[morceaux.length - 1].t += ch;
    else morceaux.push({ t: ch, c: null });
  }
  const n = morceaux.length;
  const poser = (i: number, c: Couleur) => { if (i >= 0 && i < n && !morceaux[i].c) morceaux[i].c = c; };
  // ن sakin ou tanwin : la dernière occurrence dans le mot
  const nunSakin = () => {
    for (let i = n - 1; i >= 0; i--) {
      const m = morceaux[i];
      if (TANWIN.test(m.t) || (base(m.t) === 'ن' && (SUKUN.test(m.t) || !/[َ-ِ]/.test(m.t)))) return i;
    }
    return -1;
  };

  const warsh = verset.r === 'warsh';
  // madd : la lettre qui porte ٓ (آ dans le texte Warsh). En Warsh, muttasil et munfasil font 6 temps comme le lazim.
  morceaux.forEach((m, i) => {
    if (!m.t.includes(MADDA) && !(warsh && base(m.t) === 'آ')) return;
    // أٓ (ٱلۡأٓخِرَة, لِأٓدَمَ) : ce n'est pas un signe de madd mais l'alif d'un badal. Hafs : 2 temps, sans couleur ; Warsh : 2, 4 ou 6
    if (base(m.t) === 'أ') { if (warsh) poser(i, 'jaiz'); return; }
    if (warsh) { poser(i, 'lazim'); return; }
    let suite = morceaux[i + 1];
    if (suite && base(suite.t) === 'ا' && /[\u0652\u06DF]/.test(suite.t)) suite = morceaux[i + 2];   // alif muet : قَالُوٓاْ إِنَّا est un munfasil
    if (!suite) poser(i, !/[\u0670\u06E5\u06E6]/.test(m.t) && 'صقنمسكعل'.includes(base(m.t)) ? 'lazim' : 'jaiz');   // lettre isolée (صٓ، الٓمٓ), sinon munfasil
    else if (suite.t.includes(SHADDA) || SUKUN.test(suite.t)) poser(i, 'lazim');
    else if (HAMZA.test(suite.t)) poser(i, /^[يه]\u064E\u0670\u0653/.test(m.t) && 'أإؤـ'.includes(base(suite.t)) ? 'jaiz' : 'wajib');   // يَٰٓأَيُّهَا، هَٰٓؤُلَآءِ : munfasil écrit en un mot ; sinon muttasil
    else poser(i, 'lazim');                                               // lettres isolées (الٓمٓ)
  });

  const p = verset.p[k];
  for (const [, , g, dw, , , lettre] of p?.m[1] ?? []) {
    const genre = GENRES[g];
    if (dw !== 0) continue;
    if (genre === 'qalqalah') {
      let i = morceaux.findIndex((m) => QALQALA.includes(base(m.t)) && SUKUN.test(m.t));
      if (i < 0 && QALQALA.includes(base(morceaux[n - 1]?.t ?? ''))) i = n - 1;   // à l'arrêt, en fin de mot
      poser(i, 'qalqala');
    } else if (genre === 'ikhfa' || genre === 'iqlab' || (genre === 'ghunnah' && lettre === 'ں')) {
      poser(nunSakin(), 'ghunna');
    } else if (genre === 'ghunnah') {
      poser(morceaux.findIndex((m) => base(m.t) === lettre && m.t.includes(SHADDA)), 'ghunna');
    } else if (genre === 'shadda' && morceaux.length > 2 && base(morceaux[0].t) === 'ٱ' && base(morceaux[1].t) === 'ل' && lettre !== 'ل') {
      poser(1, 'muet');                                                   // lam shamsiyya : ال de ٱلصَّلَوٰةَ
    }
  }
  // idgham vers le mot suivant : la règle est rangée sur le mot suivant (décalage -1)
  for (const [, , g, dw] of verset.p[k + 1]?.m[1] ?? []) {
    if (dw !== -1) continue;
    const genre = GENRES[g];
    if (genre === 'idgham') poser(nunSakin() >= 0 ? nunSakin() : n - 1, 'muet');
    else if (genre === 'idgham_ghunnah') poser(nunSakin() >= 0 ? nunSakin() : n - 1, 'ghunna');
  }

  // madd ʿarid : dernier mot du verset, lettre de prolongation juste avant la dernière lettre
  if (k === verset.t.length - 1 && n >= 3) {
    const a = morceaux[n - 2], av = morceaux[n - 3];
    const madd = (base(a.t) === 'ا' && /\u064E/.test(av.t)) || (base(a.t) === 'و' && /\u064F/.test(av.t) && !/[\u064E-\u0650]/.test(a.t))
      || (base(a.t) === 'ي' && /\u0650/.test(av.t) && !/[\u064E-\u0650]/.test(a.t));
    if (madd) poser(n - 2, 'jaiz');
  }
  // Warsh : madd badal, hamza puis sa lettre de prolongation (ءَا، أُو، إِي) : 2, 4 ou 6 temps
  if (warsh) morceaux.forEach((m, i) => {
    const av = morceaux[i - 1]?.t ?? '';
    if (!HAMZA.test(base(av)) || /[\u064B-\u0652]/.test(m.t)) return;
    if ((base(m.t) === 'ا' && av.includes('\u064E')) || (base(m.t) === 'و' && av.includes('\u064F')) || (base(m.t) === 'ي' && av.includes('\u0650'))) poser(i, 'jaiz');
  });
  // lettres muettes : alif de liaison en début de mot, lettre au petit rond (U+0652 dans l'écriture du Complexe)
  morceaux.forEach((m, i) => { if (base(m.t) === 'ٱ') poser(i, 'muet'); });   // aussi après و، ب، ف : وَٱلَّذِينَ
  // en Warsh, U+0652 est le soukoun : seul l'alif qui le porte est muet (ءَامَنُواْ)
  morceaux.forEach((m, i) => { if ((warsh ? 'ا' : 'اوي').includes(base(m.t)) && m.t.includes('\u0652') && !m.t.includes('\u06E1')) poser(i, 'muet'); });
  // Warsh : ل avec fatha après ص ط ظ portant fatha ou soukoun (taghlidh : ٱلصَّلَوٰةَ، ظَلَمُوا، أَطْلَعَ)
  if (warsh) morceaux.forEach((m, i) => {
    const av = morceaux[i - 1]?.t ?? '';
    if (base(m.t) === 'ل' && m.t.includes('\u064E') && 'صطظ'.includes(base(av)) && /[\u064E\u0652]/.test(av)) poser(i, 'tafkhim');
  });
  // tafkhim : lettres toujours pleines, et le ر avec fatha ou damma (ou sakin après fatha/damma)
  morceaux.forEach((m, i) => {
    const b = base(m.t);
    if ('خصضغطقظ'.includes(b)) poser(i, 'tafkhim');
    else if (b === 'ر') {
      const voy = /[\u064E\u064F\u064B\u064C\u0657\u065E\u08F0\u08F1]/.test(m.t);
      const sakin = SUKUN.test(m.t) || !/[\u064B-\u0650\u0656\u0657\u065E\u08F0-\u08F2]/.test(m.t);
      const avant = morceaux[i - 1]?.t ?? '';
      // Warsh (al-Azraq) : ر avec fatha ou damma fin après une kasra, un ي sakin, ou un sakin (non emphatique) précédé
      // d'une kasra, sauf si une lettre emphatique suit dans le mot (صِرَٰطَ reste plein)
      if (warsh && voy) {
        const avav = morceaux[i - 2]?.t ?? '';
        const fin = avant.includes('\u0650') || (base(avant) === 'ي' && SUKUN.test(avant))
          || (SUKUN.test(avant) && !'خصضغطقظ'.includes(base(avant)) && avav.includes('\u0650'));
        const lourdApres = morceaux.slice(i + 1).some((x) => 'صطضظقغخ'.includes(base(x.t)));
        if (fin && !lourdApres) return;
      }
      if (voy || (sakin && /[\u064E\u064F]/.test(avant))) poser(i, 'tafkhim');
    }
  });

  const out: { t: string; c: Couleur | null }[] = [];
  for (const m of morceaux) {
    const d = out[out.length - 1];
    if (d && d.c === m.c) d.t += m.t; else out.push({ ...m });
  }
  return out;
}
