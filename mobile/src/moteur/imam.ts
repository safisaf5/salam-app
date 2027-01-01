// Port de imam.listen (models/salam-hafs-v14/imam.py) : ce que le modèle a entendu, comparé son par son à ce
// qu'il fallait entendre, donne les remarques d'un maître de tajwid, mot par mot. Mêmes règles, mêmes seuils.
import { opcodes } from './levenshtein.ts';
import { MADD, type Ref, type Unite } from './coran.ts';

export type Langue = 'ar' | 'en' | 'fr';
export interface Note { rule: string; severity: 'jali' | 'khafi'; expected: unknown; heard: unknown; pos: number | null; msg: Partial<Record<Langue, string>> }
export interface MotEcoute { word: string; index: number; stop: boolean; ok: boolean; notes: Note[]; madd: { rule: string; heard: number; name: Partial<Record<Langue, string>> }[] }

const LONG = new Set(['ا', 'ۥ', 'ۦ']);
export const ONSET = 3;
export const HARAKAT = new Set(['َ', 'ُ', 'ِ']);
const TIME_SIX = 8.3, TIME_FIVE = 7.0;
const WARSH_GOLDEN: Record<string, number> = { MonfaselMaddRule: 6, MottaselMaddRule: 6, MottaselMaddPauseRule: 6 };

/** round() de Python : au pair le plus proche pour les demis */
export function pyRound(x: number): number {
  const f = Math.floor(x), d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

const NOMBRES_AR: Record<number, string> = { 2: 'حركتان', 3: 'ثلاث حركات', 4: 'أربع حركات', 5: 'خمس حركات', 6: 'ست حركات' };
function counts(n: number, l: Langue): string {
  if (l === 'ar') return n ? (NOMBRES_AR[n] ?? `${n} حركات`) : 'بلا مد';
  return `${n} ${l === 'en' ? 'counts' : 'temps'}`;
}
const nomL = (m: (typeof MADD)[string], l: Langue) => ({ ar: m[1], en: m[2], fr: m[3] })[l];

const T: Record<string, Record<Langue, string>> = {
  madd_short: { ar: '{name}: {heard} بدل {want}', en: '{name} too short: {heard} instead of {want}', fr: '{name} trop court : {heard} au lieu de {want}' },
  madd_long: { ar: '{name}: {heard} بدل {want}', en: '{name} too long: {heard} instead of {want}', fr: '{name} trop long : {heard} au lieu de {want}' },
  madd_missing: { ar: '{name}: المد محذوف', en: '{name} dropped: the vowel must be lengthened', fr: '{name} oublié : la voyelle doit être allongée' },
  madd_added: { ar: 'مد زائد في غير موضعه', en: 'a vowel lengthened where there is no madd', fr: 'une voyelle allongée là où il n’y a pas de madd' },
  madd_uneven: { ar: '{name}: سوِّ بين المدود ({lens})', en: '{name}: keep the same length every time ({lens})', fr: '{name} : garde la même longueur à chaque fois ({lens})' },
  ghunnah_short: { ar: 'الغنة ناقصة: أطِل الغنة حركتين', en: 'ghunnah too short: hold the nasal sound for 2 counts', fr: 'ghunna trop courte : tiens le son nasal 2 temps' },
  ikhfa_izhar: { ar: 'إخفاء: أظهرتَ النون، والصواب إخفاؤها مع الغنة', en: 'ikhfaʾ: the nun was pronounced clearly; hide it with ghunnah', fr: 'ikhfaʾ : le noun a été prononcé clairement ; il faut le cacher avec la ghunna' },
  ikhfa_short: { ar: 'إخفاء: الغنة قصيرة', en: 'ikhfaʾ: the ghunnah is too short', fr: 'ikhfaʾ : la ghunna est trop courte' },
  iqlab_missed: { ar: 'إقلاب: تُقلب النون ميمًا مخفاة مع الغنة', en: 'iqlab: the nun becomes a hidden mim with ghunnah before ب', fr: 'iqlab : le noun devient un mim caché avec ghunna devant ب' },
  idgham_missed: { ar: 'إدغام: أظهرتَ النون، والصواب إدغامها في {letter}', en: 'idgham: the nun was pronounced; merge it into {letter}', fr: 'idgham : le noun a été prononcé ; il faut le fondre dans {letter}' },
  idgham_ghunnah_short: { ar: 'إدغام بغنة: الغنة ناقصة', en: 'idgham with ghunnah: the ghunnah is missing', fr: 'idgham avec ghunna : la ghunna manque' },
  shadda_missing: { ar: 'الشدة على {letter} غير ظاهرة', en: 'the shadda on {letter} was not pronounced', fr: 'la chadda sur {letter} n’a pas été prononcée' },
  qalqalah_missing: { ar: 'القلقلة غير ظاهرة على {letter}', en: 'qalqalah missing on {letter}: let it bounce', fr: 'qalqala absente sur {letter} : fais-la rebondir' },
  letter: { ar: 'نطقتَ {heard} بدل {want}', en: 'pronounced {heard} instead of {want}', fr: '{heard} prononcé au lieu de {want}' },
  vowel: { ar: 'الحركة: {heard} بدل {want}', en: 'wrong vowel: {heard} instead of {want}', fr: 'mauvaise voyelle : {heard} au lieu de {want}' },
  dropped: { ar: 'سقط حرف: {want}', en: 'a sound was dropped: {want}', fr: 'un son a été omis : {want}' },
  added: { ar: 'زيادة: {heard}', en: 'an extra sound: {heard}', fr: 'un son en trop : {heard}' },
  word_missing: { ar: 'لم تُقرأ هذه الكلمة', en: 'this word was not heard', fr: 'ce mot n’a pas été entendu' },
};
function msg(kind: string, l: Langue, k: Record<string, string> = {}): string {
  return T[kind][l].replace(/\{(\w+)\}/g, (_, x) => k[x] ?? '');
}
const VOWEL_NAME: Record<string, [string, string, string]> = { 'َ': ['فتحة', 'a (fatha)', 'a (fatha)'], 'ُ': ['ضمة', 'u (damma)', 'ou (damma)'], 'ِ': ['كسرة', 'i (kasra)', 'i (kasra)'] };

/** b[i] = position dans l'entendu qui correspond à la position i de l'attendu */
export function bornes(ref: string, heard: string): number[] {
  const b = new Array(ref.length + 1).fill(0);
  for (const [, i1, i2, j1, j2] of opcodes(ref, heard)) {
    for (let k = i1; k <= i2; k++) b[k] = j1 + (i2 > i1 ? pyRound(((k - i1) * (j2 - j1)) / (i2 - i1)) : 0);
  }
  b[ref.length] = heard.length;
  return b;
}

export function run(heard: string, a: number, b: number, c: string): [number, number, number] {
  let k = -1;
  for (let x = a; x < b; x++) if (heard[x] === c) { k = x; break; }
  if (k < 0) return [0, a, a];
  let s = k, e = k;
  while (s > 0 && heard[s - 1] === c) s--;
  while (e < heard.length && heard[e] === c) e++;
  return [e - s, s, e];
}

export function dur(heard: string, times: number[], s: number, e: number): number {
  const a = s && HARAKAT.has(heard[s - 1]) ? times[s - 1] : times[s];
  return Math.max(0, times[Math.min(e, times.length - 1)] - a);
}

function tempoDe(ref: Ref, heard: string, b: number[], times: number[] | null, tempo: number[] | null): number | null {
  if (!times || times.length !== heard.length + 1) return null;
  const ends = new Set(ref.ends.length ? ref.ends : [ref.words.length - 1]);
  let nat: number[] = [];
  for (const u of ref.units) {
    if (u.kind === 'madd' && u.rule === 'NormalMaddRule' && !ends.has(u.word)) {
      const [n, s, e] = run(heard, Math.max(0, b[u.s] - 1), Math.min(heard.length, b[u.e] + 1), u.char);
      if (n >= 1 && n <= 3) nat.push(dur(heard, times, s, e));
    }
  }
  nat = nat.filter((d) => d > 0.08 && d < 2.0);
  if (tempo) { tempo.push(...nat); tempo.splice(0, Math.max(0, tempo.length - 40)); }
  const src = nat.length >= 2 ? nat : tempo && tempo.length >= 3 ? tempo : [];
  if (!src.length) return null;
  const srt = [...src].sort((x, y) => x - y);
  // deux madd seulement : le plus court. L'autre est souvent tenu parce que le récitant s'y arrête (17:7, « فَلَهَا ») : pris pour
  // mesure, il ferait paraître trop court un madd de 6 temps
  return srt[srt.length === 2 ? 0 : Math.floor(srt.length / 2)] / 2;
}

/** un son sans sa longueur : répétitions fondues, marques de madd / ghunna retirées */
export function stripLen(s: string): string {
  let out = '';
  for (const c of s) if (!out.length || out[out.length - 1] !== c) out += c;
  return [...out].filter((c) => !LONG.has(c) && !'ںڇ۾'.includes(c)).join('');
}

export interface Options {
  langs?: Langue[]; heardProbs?: number[] | null; minProb?: number; minProbJali?: number | null;
  heardTimes?: number[] | null; tempo?: number[] | null; onset?: number;
}

export function listen(ref: Ref, heard0: string, o: Options = {}): MotEcoute[] {
  const langs = o.langs ?? ['ar', 'en', 'fr'];
  const probs = o.heardProbs ?? null, minProb = o.minProb ?? 0.7, onset = o.onset ?? ONSET;
  const heard = heard0.replaceAll(' ', '');
  const b = bornes(ref.phonemes, heard);
  const notes: Note[][] = ref.words.map(() => []);
  const covered = new Array(ref.phonemes.length).fill(false);
  let pos: number | null = null;
  let span: [number, number] = [0, 0];

  const unsure = (hs: number, he: number, thr?: number) => {
    if (!probs || !probs.length) return false;
    const seg = probs.slice(Math.max(0, hs - 1), Math.min(probs.length, he + 1));
    return seg.length > 0 && Math.min(...seg) < (thr ?? minProb);
  };
  const jaliThr = o.minProbJali ?? minProb;
  const parLangue = (kind: string, k: Record<string, string | Partial<Record<Langue, string>>> = {}) => {
    const m: Partial<Record<Langue, string>> = {};
    for (const l of langs) {
      const kk: Record<string, string> = {};
      for (const [a, v] of Object.entries(k)) kk[a] = typeof v === 'string' ? v : (v[l] ?? '');
      m[l] = msg(kind, l, kk);
    }
    return m;
  };
  const add = (w: number, rule: string, sev: 'jali' | 'khafi', exp: unknown, got: unknown, kind: string,
               k: Record<string, string | Partial<Record<Langue, string>>> = {}) => {
    if (unsure(span[0], span[1])) return;
    notes[w].push({ rule, severity: sev, expected: exp, heard: got, pos, msg: parLangue(kind, k) });
  };
  const count = (s: string, c: string) => [...s].filter((x) => x === c).length;
  const moreNun = (u: Unite, hs: number, he: number) =>
    count(heard.slice(Math.max(0, hs - 2), he), 'ن') > count(ref.phonemes.slice(Math.max(0, u.s - 2), u.e), 'ن');

  const maddSeen = new Map<string, [number, number][]>();
  const maddHeard: MotEcoute['madd'][] = ref.words.map(() => []);
  const unit = tempoDe(ref, heard, b, o.heardTimes ?? null, o.tempo ?? null);
  const noms = (r: string) => { const m: Partial<Record<Langue, string>> = {}; for (const l of langs) m[l] = nomL(MADD[r], l); return m; };

  for (const u of ref.units) {
    for (let x = u.s; x < u.e; x++) covered[x] = true;
    const hs = b[u.s], he = b[u.e];
    pos = u.s; span = [hs, he];
    if (u.kind === 'madd') {
      let [n, rs, re] = run(heard, Math.max(0, hs - 1), Math.min(heard.length, he + 1), u.char);
      if (u.rule.startsWith('Leen') && n > 0) n += 1;
      const sym = n;
      let allowed = u.allowed;
      let shown = n ? (n <= 3 ? 2 : n <= 5 ? 4 : 6) : 0;
      if (unit && (n === 4 || n === 5)) {
        const tc = dur(heard, o.heardTimes!, rs, re) / unit;
        n = tc >= TIME_SIX ? 6 : tc >= TIME_FIVE ? 5 : 4;
        shown = tc >= TIME_SIX ? 6 : 4;
        if (ref.riwaya === 'warsh' && u.rule in WARSH_GOLDEN) { allowed = [6]; shown = tc >= TIME_FIVE ? 6 : 4; }
      }
      const name = MADD[u.rule];
      let near = allowed[0];
      for (const a of allowed) if (Math.abs(a - n) < Math.abs(near - n)) near = a;
      if (!maddSeen.has(u.rule)) maddSeen.set(u.rule, []);
      maddSeen.get(u.rule)!.push([u.word, sym]);
      if (shown && u.rule !== 'NormalMaddRule') maddHeard[u.word].push({ rule: u.rule, heard: shown, name: noms(u.rule) });
      if (n === 0 && !u.rule.startsWith('Leen')) {
        add(u.word, u.rule, 'jali', u.golden, 0, 'madd_missing', { name: noms(u.rule) });
      } else if (Math.abs(n - near) > 1 && !unsure(hs, he)) {
        const m: Partial<Record<Langue, string>> = {};
        const want = u.allowed.includes(u.golden) ? u.golden : near;
        for (const l of langs) m[l] = msg(n > near ? 'madd_long' : 'madd_short', l, { name: nomL(name, l), heard: counts(n, l), want: counts(want, l) });
        notes[u.word].push({ rule: u.rule, severity: 'khafi', expected: [...allowed].sort((x, y) => x - y), heard: n, pos: u.s, msg: m });
      }
    } else if (u.kind === 'qalqalah') {
      if (!heard.slice(Math.max(0, hs - 1), he + 1).includes('ڇ')) {
        add(u.word, 'qalqalah', 'khafi', 'ڇ', '', 'qalqalah_missing', { letter: u.s ? ref.phonemes[u.s - 1] : '' });
      }
    } else if (u.kind === 'ikhfa') {
      const [n] = run(heard, hs, Math.max(he, hs + 1), 'ں');
      if (n === 0 && heard.slice(hs, he + 1).includes('ن')) add(u.word, 'ikhfa', 'khafi', u.golden, 0, 'ikhfa_izhar');
      else if (n && n < u.golden - 1) add(u.word, 'ikhfa', 'khafi', u.golden, n, 'ikhfa_short');
    } else if (u.kind === 'iqlab') {
      if (!heard.slice(Math.max(0, hs - 1), he + 1).includes('۾')) add(u.word, 'iqlab', 'khafi', u.golden, 0, 'iqlab_missed');
    } else if (u.kind === 'ghunnah' || u.kind === 'idgham_ghunnah') {
      const [n] = run(heard, Math.max(0, hs - 1), Math.min(heard.length, he + 1), u.char);
      if (u.kind === 'idgham_ghunnah' && u.char !== 'ن' && moreNun(u, hs, he)) add(u.word, 'idgham', 'khafi', u.golden, n, 'idgham_missed', { letter: u.char });
      else if (n < u.golden) add(u.word, u.kind, 'khafi', u.golden, n, u.kind === 'ghunnah' ? 'ghunnah_short' : 'idgham_ghunnah_short');
    } else if (u.kind === 'shadda' || u.kind === 'idgham') {
      const [n] = run(heard, Math.max(0, hs - 1), Math.min(heard.length, he + 1), u.char);
      if (u.kind === 'idgham' && moreNun(u, hs, he)) add(u.word, 'idgham', 'khafi', 2, n, 'idgham_missed', { letter: u.char });
      else if (n === 1) add(u.word, 'shadda', 'jali', 2, 1, 'shadda_missing', { letter: u.char });
    }
  }

  const permis = new Set([...LONG, 'ڇ', 'ں', '۾', 'ن', 'م']);
  for (const [tag, i1, i2, j1, j2] of opcodes(ref.phonemes, heard)) {
    if (tag === 'equal') continue;
    const exp = ref.phonemes.slice(i1, i2), got = heard.slice(j1, j2);
    if (i2 > i1 && covered.slice(i1, i2).every(Boolean) && (!got || [...got].every((c) => exp.includes(c) || permis.has(c)))) continue;
    if (tag === 'insert' && ref.units.some((u) => u.kind === 'madd' && u.s <= i1 && i1 <= u.e && [...got].every((c) => c === u.char))) continue;
    if (ref.riwaya === 'warsh' && (tag === 'insert' || tag === 'replace') && [...stripLen(got)].every((c) => c === 'ء' || HARAKAT.has(c)) && got.includes('ء')) continue;
    let w = ref.spans.findIndex(([a, z]) => a <= i1 && i1 < z);
    if (w < 0) w = ref.words.length - 1;
    pos = i1; span = [j1, j2];
    if (i1 < onset) continue;
    const eCore = stripLen(exp), gCore = stripLen(got);
    if (eCore === gCore) continue;
    if (unsure(j1, j2, jaliThr)) continue;
    if (tag === 'replace' && eCore.length === 1 && gCore.length === 1 && HARAKAT.has(eCore) && HARAKAT.has(gCore)) {
      const L = { ar: 0, en: 1, fr: 2 } as const;
      const m: Partial<Record<Langue, string>> = {};
      for (const l of langs) m[l] = msg('vowel', l, { want: VOWEL_NAME[eCore][L[l]], heard: VOWEL_NAME[gCore][L[l]] });
      notes[w].push({ rule: 'vowel', severity: 'jali', expected: exp, heard: got, pos: i1, msg: m });
    } else if (tag === 'replace') {
      add(w, 'letter', 'jali', exp, got, 'letter', { want: exp, heard: got });
    } else if (tag === 'delete') {
      if ([...exp].every((c) => LONG.has(c) || HARAKAT.has(c)) && exp.length === 1) continue;
      add(w, 'dropped', 'jali', exp, '', 'dropped', { want: exp });
    } else if (tag === 'insert') {
      if (i1 === 0 || i1 === ref.phonemes.length) continue;
      if ([...got].every((c) => LONG.has(c))) {
        if (got.length >= 2) add(w, 'madd_added', 'khafi', '', got, 'madd_added');
        continue;
      }
      if (got.length === 1 && HARAKAT.has(got)) continue;
      add(w, 'added', 'jali', '', got, 'added', { heard: got });
    }
  }

  ref.spans.forEach(([a, z], k) => {
    if (z > a && b[z] - b[a] <= Math.max(0, Math.floor((z - a) / 4))) {
      notes[k] = [{ rule: 'word', severity: 'jali', expected: ref.phonemes.slice(a, z), heard: heard.slice(b[a], b[z]), pos: a, msg: parLangue('word_missing') }];
    }
  });

  for (const [rule, seen] of maddSeen) {
    if (['MonfaselMaddRule', 'MottaselMaddRule', 'AaredMaddRule', 'BadalMadd'].includes(rule) && seen.length >= 2) {
      const lens = seen.map(([, n]) => n).filter(Boolean);
      if (lens.length && Math.max(...lens) - Math.min(...lens) >= 2) {
        const moy = pyRound(lens.reduce((x, y) => x + y, 0) / lens.length);
        let w = seen[0];
        for (const x of seen) if (Math.abs(x[1] - moy) > Math.abs(w[1] - moy)) w = x;
        notes[w[0]].push({ rule: rule + ':uneven', severity: 'khafi', expected: 'same', heard: lens, pos: null,
                           msg: parLangue('madd_uneven', { name: noms(rule), lens: lens.join(' / ') }) });
      }
    }
  }

  const idx = ref.index.length ? ref.index : ref.words.map((_, k) => k);
  const fins = ref.ends.slice(0, -1);
  return ref.words.map((word, k) => ({ word, index: idx[k], stop: fins.includes(k), ok: notes[k].length === 0, notes: notes[k], madd: maddHeard[k] }));
}
