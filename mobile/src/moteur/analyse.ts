// Port de moteur.analyser (service/salam_service/moteur.py) à partir de ce que le modèle a entendu :
// seuils calibrés, filtres de fausses alertes, niveau « apprenant », instants des mots et des fautes.
import { forme, recite, type Mot, type Ref } from './coran.ts';
import { bornes, dur, listen, run, type MotEcoute, type Note, type Langue } from './imam.ts';
import { phrase } from './remarques.ts';
import { estMadd, motMeconnaissable, niveauDeLaNote, type Niveau } from './niveaux.ts';

// training/configs/seuils_hafs_salam-hafs-sg1.json
export const SEUILS = { minProb: 0.2, minProbJali: 0.5, fin: 0.95 as number | null };
// Dernier mot du verset : « fin » évite des fausses alertes de lettres et de voyelles, mais cachait 26 des 30 qalqala oubliées que
// le modèle avait bien entendues (qdat). Une règle nommée ici garde son propre seuil. En Warsh, le modèle n'écrit pas toujours le
// rebond des récitants connus : rien n'y change.
export const SEUILS_FIN: Record<Ref['riwaya'], Record<string, number>> = { hafs: { qalqalah: 0.2 }, warsh: {} };

export interface Entendu { entendu: string; probs: number[]; temps: number[] }
export interface Zone { debut: number; fin: number; ph: [number, number] }
export interface MotAnalyse {
  conseils: string[]; index: number; texte: string; ok: boolean; madd: { nom: string; entendu: number }[];
  remarques: string[]; regles: string[]; debut: number | null; fin: number | null; zones: (Zone | null)[];
}
export interface Analyse { entendu: string; duree_s: number; mots: MotAnalyse[] }

const VOYELLES = 'َُِ', LONGUES = 'اۥۦ';
const HARAKAT_S = new Set(['َ', 'ُ', 'ِ', 'ْ']);
/** fin de verset sans pause : allongement d'un temps, sans voyelle finale, ta marbuta en ت, tanwin de pause (ـَا)
 *  en ن. « يُنفِقُۥۥۥۥن » devient « يُنفِقُۥن », que l'on retrouve dans « يُنفِقُۥۥنَ » lié, pas dans « يُنفِقِۦۦنَ ». */
/** la voyelle du tanwin écrit d'un mot (ً ٌ ٍ → َ ُ ِ), ou '' */
const tanwin = (t: string) => (/[\u064B\u08F0]/.test(t) ? 'َ' : /[\u064C\u08F1]/.test(t) ? 'ُ' : /[\u064D\u08F2]/.test(t) ? 'ِ' : '');
const lier = (x: string) => x.replace(/([اۥۦ])\1+/g, '$1').replace(/َ([يو])\1+/g, 'َ$1').replace(/ڇ$/, '').replace(/[َُِ]$/, '').replace(/ه$/, 'ت').replace(/َا$/, 'َن');
const FIN_VERSET = new Set([...'َُِْاۥۦنمهتًٌٍ']);
// comme round() de Python : sur la valeur binaire exacte (3.355 → 3.35)
const r3 = (x: number) => parseFloat(x.toFixed(3));

function voyellesAjoutees(ref: Ref, entendu: string, probs: number[], seuil: number): Map<number, string> {
  const ph = ref.phonemes, b = bornes(ph, entendu), out = new Map<number, string>();
  ref.spans.forEach(([a, e], i) => {
    if (e <= a || (VOYELLES + LONGUES).includes(ph[e - 1]) || (e < ph.length && (VOYELLES + LONGUES).includes(ph[e]))) return;
    for (let j = Math.max(b[e - 1] - 1, 0); j < Math.min(b[e - 1] + 2, entendu.length - 2); j++) {
      if (entendu[j] === ph[e - 1] && j + 2 < entendu.length + 1 && VOYELLES.includes(entendu[j + 1] ?? '#')
          && LONGUES.includes(entendu[j + 2] ?? '#')) {
        if (Math.min(...probs.slice(j + 1, j + 3)) >= seuil) out.set(i, entendu.slice(j + 1, j + 3));
        break;
      }
    }
  });
  return out;
}

/** « garde la même longueur à chaque fois » : le mot à reprendre, ou null si le reproche ne tient pas. Le modèle écrit parfois 2 temps
 *  pour un madd aussi long que les autres : la durée doit confirmer l'écart. Un madd déjà signalé trop court suffit, l'autre est juste. */
const ECART_DUREE = 1.5;
function motInegal(ref: Ref, entendu: string, temps: number[], bh: number[], regle: string, ecoute: MotEcoute[]): number | null {
  const vus = ref.units.filter((u) => u.kind === 'madd' && u.rule === regle).map((u) => {
    const [n, s, e] = run(entendu, Math.max(0, bh[u.s] - 1), Math.min(entendu.length, bh[u.e] + 1), u.char);
    return { mot: u.word, n, d: n && temps.length > e ? dur(entendu, temps, s, e) : 0 };
  }).filter((x) => x.n > 0);
  if (vus.length < 2 || vus.some((x) => ecoute[x.mot]?.notes.some((y) => y.rule === regle))) return null;
  const long = vus.reduce((x, y) => (y.n > x.n ? y : x)), court = vus.reduce((x, y) => (y.n < x.n ? y : x));
  if (temps.length && long.d < ECART_DUREE * court.d) return null;
  const moy = vus.reduce((x, y) => x + y.n, 0) / vus.length, loin = (x: { n: number }) => Math.abs(x.n - moy);
  return vus.reduce((x, y) => (loin(y) > loin(x) + 1e-9 || (Math.abs(loin(y) - loin(x)) < 1e-9 && y.n < x.n) ? y : x)).mot;   // à égalité, le plus court
}

function chaddaAjoutee(phonemes: string, n: Note): string | null {
  if (n.rule !== 'added' || n.pos == null) return null;
  const sons = new Set([...String(n.heard ?? '')].filter((c) => !HARAKAT_S.has(c)));
  if (sons.size !== 1) return null;
  const c = [...sons][0], i = n.pos;
  const avant = [...phonemes.slice(0, i)].reverse().find((x) => !HARAKAT_S.has(x)) ?? null;
  const apres = [...phonemes.slice(i)].find((x) => !HARAKAT_S.has(x)) ?? null;
  return c === avant || c === apres ? c : null;
}

export function tempsDesMots(ref: Ref, entendu: string, temps: number[]): [number, number][] {
  if (!entendu || !temps.length) return ref.spans.map(() => [0, 0]);
  const b = bornes(ref.phonemes, entendu);
  return ref.spans.map(([a, e]) => {
    const ha = b[a], he = b[e];
    const d = temps[Math.min(ha, temps.length - 1)] - 0.08;
    const f = temps[Math.min(he, temps.length - 1)] + (he >= entendu.length ? 0.15 : -0.02);
    return [r3(Math.max(0, d)), r3(Math.max(d + 0.05, f))];
  });
}

export interface Demande {
  mots: Mot[];            // le passage attendu (mots d'un ou plusieurs versets)
  finDeVerset: boolean;   // le dernier mot est le dernier du verset (seuil plus strict)
  apres?: Mot;            // le mot qui suit le passage : son début, entendu à la fin d'un souffle coupé trop tôt, n'est pas une faute
  niveau?: Niveau | 'strict' | 'apprenant';   // 1 (mots) à 5 (professeur) ; anciens noms : apprenant = 3, strict = 5
  langue?: Langue;
  premierIndex?: number;  // index affiché du premier mot (1 par défaut)
  duree: number;          // secondes d'audio
}

export function analyser(x: Entendu, d: Demande): Analyse {
  const langue = d.langue ?? 'fr', debut0 = d.premierIndex ?? 1;
  const niveau: Niveau = d.niveau === 'strict' || d.niveau == null ? 5 : d.niveau === 'apprenant' ? 3 : d.niveau;
  if (!x.entendu) return { entendu: '', duree_s: d.duree, mots: [] };
  const ref = recite(d.mots, x.entendu, 4, 3, d.apres);
  const [entendu, probs, temps] = ref.coupe ? [x.entendu.slice(0, ref.coupe), x.probs.slice(0, ref.coupe), x.temps.slice(0, ref.coupe + 1)]
    : [x.entendu, x.probs, x.temps];
  const opts = { heardProbs: probs, minProb: SEUILS.minProb, minProbJali: SEUILS.minProbJali, langs: [langue], heardTimes: temps };
  const ecoute: MotEcoute[] = listen(ref, entendu, opts);
  if (SEUILS.fin && ecoute.length && d.finDeVerset && !ref.coupe && !ecoute[ecoute.length - 1].ok) {
    const strict = listen(ref, entendu, { ...opts, minProb: Math.max(SEUILS.minProb, SEUILS.fin), minProbJali: Math.max(SEUILS.minProbJali, SEUILS.fin) });
    const der = strict[strict.length - 1];
    for (const [regle, seuil] of Object.entries(SEUILS_FIN[ref.riwaya])) {
      if (der.notes.some((n) => n.rule === regle || n.rule === 'word')) continue;
      const x = listen(ref, entendu, { ...opts, minProb: seuil });
      der.notes.push(...x[x.length - 1].notes.filter((n) => n.rule === regle));
      der.ok = !der.notes.length;
    }
    ecoute[ecoute.length - 1] = der;
  }
  for (const [i, son] of voyellesAjoutees(ref, entendu, probs, SEUILS.minProbJali)) {
    if (i < ecoute.length) {
      ecoute[i].ok = false;
      const m = { fr: `Voyelle ajoutée en fin de mot (« ${son} ») : le mot se termine par une consonne.`,
                  en: `Vowel added at the end of the word (${son}): it ends on a consonant.`, ar: `زيادة حرف مد في آخر الكلمة (${son})` };
      ecoute[i].notes.push({ rule: 'voyelle_ajoutee', severity: 'jali', expected: '', heard: son, pos: null, msg: { [langue]: m[langue] ?? son } });
    }
  }
  for (const w of ecoute) for (const n of w.notes) {
    const c = chaddaAjoutee(ref.phonemes, n);
    if (c) {
      n.rule = 'chadda_ajoutee';
      const m = { fr: `chadda en trop sur ${c} : la lettre est doublée alors qu'elle est simple ici.`, en: `extra shadda on ${c}: the letter is doubled but should be single here.`, ar: `تشديد زائد على ${c}` };
      n.msg = { [langue]: m[langue] ?? c };
    }
  }
  // mots du début ou de la fin jamais entendus : l'enregistrement a commencé après ou s'est arrêté avant
  for (const w of ecoute) { if (!w.notes.length || w.notes.some((n) => n.rule !== 'word')) break; w.notes = []; w.ok = true; }
  for (const w of [...ecoute].reverse()) { if (!w.notes.length || w.notes.some((n) => n.rule !== 'word')) break; w.notes = []; w.ok = true; }
  const bh = bornes(ref.phonemes, entendu);
  for (const w of [...ecoute]) for (const n of w.notes.filter((y) => y.rule.endsWith(':uneven'))) {
    const mot = motInegal(ref, entendu, temps, bh, n.rule.replace(':uneven', ''), ecoute);
    if (mot != null && ecoute[mot] === w) continue;
    w.notes = w.notes.filter((y) => y !== n); w.ok = !w.notes.length;
    if (mot != null && ecoute[mot]) { ecoute[mot].notes.push(n); ecoute[mot].ok = false; }
  }
  // fausses alertes : sons en trop de 5 sons et plus (mots voisins), consonne finale « omise » à la pause
  ecoute.forEach((w, k) => {
    const garde = w.notes.filter((n) => {
      const h = typeof n.heard === 'string' ? n.heard : '', e = typeof n.expected === 'string' ? n.expected : '';
      if (n.rule === 'added' && h.length >= 5) return false;
      // lettre doublée au tout début ou à la toute fin du souffle : la découpe est tombée dedans, l'autre moitié est dans le souffle voisin
      if (n.rule === 'shadda' && typeof n.pos === 'number' && (bh[n.pos] === 0 || (bh[n.pos + 2] >= entendu.length && n.pos + 2 < ref.phonemes.length))) return false;
      if (n.rule === 'dropped' && k === ecoute.length - 1 && k < ref.spans.length && typeof n.pos === 'number'
          && n.pos + e.length >= ref.spans[k][1] && e.length <= 3) return false;
      // Warsh, « ٱلسَّمَآءِ يَايَةً » : la hamza du mot (forme « d ») devient un ya ou un waw après une autre hamza. v14 a appris ces
      // mots sans leur ya et ne l'écrit pas, même quand il est dit
      const m = d.mots[w.index];
      if (ref.riwaya === 'warsh' && n.rule === 'dropped' && ['ي', 'يَ', 'و', 'وَ'].includes(e) && m && n.pos === ref.spans[k]?.[0]
          && (m.verset.p[m.k].d ?? m.verset.p[m.k].m)[0][0] === 'ء') return false;
      // Warsh, « allâtî » (« celles qui », dix fois) : v14 a appris ces mots avec un « a » court, et l'écrit souvent ainsi quand le
      // « â » est bien dit. Les deux longueurs passent, jusqu'au prochain modèle Warsh (eval/resultats/warsh-allati.md)
      if (ref.riwaya === 'warsh' && n.rule === 'NormalMaddRule' && n.heard === 0 && typeof n.pos === 'number'
          && ref.phonemes.slice(n.pos - 3, n.pos + 4) === 'للَااتِ') return false;
      return true;
    });
    if (garde.length !== w.notes.length) { w.notes = garde; w.ok = w.ok || !garde.length; }
  });
  // liaison entre deux versets : le texte attendu met une pause à chaque fin de verset (« يُنفِقُونْ ») et un départ
  // au début du suivant (« ءَلَّذِينَ ») ; l'imam qui enchaîne lit « يُنفِقُونَ ٱلَّذِينَ », juste aussi. Les deux mots
  // de part et d'autre sont jugés ensemble (l'alignement glisse d'un mot à l'autre) : s'ils sonnent exactement comme
  // la fin sans pause suivie du début sans hamza de liaison, aucun des deux n'est une faute.
  for (let k = 1; k < ecoute.length && k < ref.spans.length; k++) {
    const g = ecoute.find((w) => w.index === k - 1), h = ecoute.find((w) => w.index === k);
    const m = d.mots[k - 1], n = d.mots[k];
    if (!g || !h || !m || !n || (g.ok && h.ok) || m.k !== m.verset.t.length - 1 || n.k !== 0) continue;
    const a0 = ref.spans[k - 1][0], [b0, b1] = ref.spans[k];
    // le mot en pause, même si recite l'a cru lié : à peine arrêté, le rebond d'une qalqala s'écrit souvent comme une voyelle (« أَحَدُ »)
    const pause = forme(m, k === 1, true, false, false)[0], fin = lier(pause);
    const un = (x: string) => x.replace(/([اۥۦ])\1+/g, '$1');
    const debut = un(ref.phonemes.slice(b0, b1));
    // le début du verset suivant : sans sa hamza de liaison si l'imam enchaîne, avec s'il a marqué l'arrêt
    const debuts = n.verset.t[0].startsWith('ٱ') ? [debut, debut.replace(/^ء[َُِ]/, '')] : [debut];
    const oui = un(entendu.slice(bh[a0], bh[b1]));
    // entre les deux : la voyelle de liaison (le modèle en entend parfois deux, « نَِ ») ; après un tanwin, sa voyelle
    // et son noun, prononcé ن, caché (ں), changé en م (۾) devant ب, ou fondu dans la lettre suivante (« رَحمَتَللِ »)
    const tv = tanwin(m.verset.t[m.k]);
    // pause d'un tanwin fatha : « ـَا » (devenu « ـَن » par lier), sauf sur ta marbuta (« ـه ») ; les autres tombent
    const base = tv === 'َ' ? fin.replace(/َن$/, '') : fin;
    // sans voyelle du tout, la qalqala manque vraiment
    const milieu = (x: string, d2: string) => (x || !pause.endsWith('ڇ')) && /^[َُِ]{0,2}ں*$/.test(x)
      || (!!tv && new RegExp(`^${tv}{1,2}(ن|ں+|م+|۾+|${d2[0] ?? 'ن'})?[َُِ]?$`).test(x));
    if (debuts.some((d2) => [base, fin].some((f) => oui.startsWith(f) && oui.endsWith(d2) && oui.length >= f.length + d2.length
        && milieu(oui.slice(f.length, oui.length - d2.length), d2)))) { g.notes = []; g.ok = true; h.notes = []; h.ok = true; }
  }
  // dernier mot du souffle avec tanwin : coupé à un signe de pause ou au creux d'une lecture enchaînée, il peut
  // finir en pause (« رَحمَه ») ou déjà lié (« رَحمَتَا », « رَحمَتَن ») ; la voyelle du tanwin doit être la bonne
  const der = ecoute[ecoute.length - 1];
  if (der && !der.ok && der.index < ref.spans.length && d.mots[der.index]) {
    const m = d.mots[der.index], tv = tanwin(m.verset.t[m.k]);
    const [a, b] = ref.spans[der.index];
    const fin = lier(ref.phonemes.slice(a, b)), base = tv === 'َ' ? fin.replace(/َن$/, '') : fin;
    const oui = entendu.slice(bh[a]).replace(/([اۥۦ])\1+/g, '$1');
    if (tv && oui.startsWith(base) && new RegExp(`^${tv}{0,2}(ا|ن|ں+)?$`).test(oui.slice(base.length))) { der.notes = []; der.ok = true; }
  }
  const bm = tempsDesMots(ref, entendu, temps);
  const zone = (n: Note, k: number): Zone | null => {
    const p = n.pos;
    if (typeof p !== 'number' || k >= ref.spans.length) return null;
    const le = typeof n.expected === 'string' ? Math.max(n.expected.length, 1) : 1;
    const q = Math.min(p + le, ref.phonemes.length);
    const t0 = temps[Math.min(bh[p], temps.length - 1)], t1 = temps[Math.min(bh[q], temps.length - 1)];
    let a = t0 - 0.15, f = t1 + 0.15;
    if (f - a < 0.6) { const m = (a + f) / 2; a = m - 0.3; f = m + 0.3; }
    return { debut: r3(Math.max(0, a)), fin: r3(f), ph: [p - ref.spans[k][0], q - ref.spans[k][0]] };
  };
  const mots: MotAnalyse[] = ecoute.map((w0) => {
    const k = w0.index;
    const [debut, fin] = k >= 0 && k < bm.length ? bm[k] : [null, null];
    let w = w0, conseils: Note[] = [];
    if (niveau === 1) {
      // débutant : seul compte le mot lui-même ; aucune remarque de prononciation. Un madd ne fait pas douter du mot.
      const [a, e] = k >= 0 && k < ref.spans.length ? ref.spans[k] : [0, 0];
      const faux = w.notes.some((n) => n.rule === 'word') || (w.notes.some((n) => !estMadd(n.rule)) && e > a
        && motMeconnaissable(ref.phonemes.slice(a, e), entendu.slice(bh[a], bh[e])));
      const n0 = w.notes.find((n) => n.rule === 'word') ?? w.notes.find((n) => !estMadd(n.rule));
      const different = { fr: 'Ce n’est pas le bon mot : réécoute et compare avec le texte.', en: 'This is not the right word: listen again and compare with the text.', ar: 'ليست هذه الكلمة المطلوبة' };
      w = { ...w, ok: !faux, notes: faux && n0 ? [n0.rule === 'word' ? n0 : { ...n0, rule: 'mot_different', msg: { [langue]: different[langue] ?? different.fr } }] : [] };
    } else if (niveau < 5) {
      const dures = w.notes.filter((n) => niveauDeLaNote(n) <= niveau);
      // le niveau juste au-dessus reste en conseil ; au-delà, on n'en parle pas encore
      conseils = w.notes.filter((n) => niveauDeLaNote(n) === niveau + 1 || (niveau >= 3 && niveauDeLaNote(n) > niveau));
      w = { ...w, ok: !dures.length, notes: dures };
    }
    return {
      conseils: conseils.map((n) => n.msg[langue] ?? ''),
      index: debut0 + k, texte: w.word, ok: w.ok,
      madd: w.madd.map((m) => ({ nom: m.name[langue] ?? '', entendu: m.heard })),
      remarques: w.notes.map((n) => phrase(n.rule, n.expected ?? '', n.heard ?? '', langue) ?? n.msg[langue] ?? ''),
      regles: w.notes.map((n) => n.rule),
      debut, fin,
      zones: w.notes.map((n) => zone(n, k)),
    };
  });
  return { entendu: x.entendu, duree_s: parseFloat(d.duree.toFixed(2)), mots };
}
