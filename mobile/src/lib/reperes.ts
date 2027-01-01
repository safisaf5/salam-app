// Page, juz et hizb d'un verset, sans attendre que tout le Coran soit chargé. Chaque lecture a son découpage : en Warsh, celui du
// mushaf du Complexe (scripts/marques_warsh.py), qui diffère de Hafs à quelques versets près.
const HAFS: { page: [number, number][]; juz: [number, number][]; quart: [number, number][] } = require('../donnees/mushaf.json');
const WARSH: { page: [number, number][] } = require('../donnees/mushaf_warsh.json');
const MARQUES: { rub: [number, number, number][]; sajda: [number, number][]; juz: [number, number][]; quart: [number, number][] } = require('../donnees/marques_warsh.json');
export const juzDe = (riwaya: string) => (riwaya === 'warsh' ? MARQUES.juz : HAFS.juz);
export const quartsDe = (riwaya: string) => (riwaya === 'warsh' ? MARQUES.quart : HAFS.quart);
const rang = (l: [number, number][], s: number, v: number) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m][0] < s || (l[m][0] === s && l[m][1] <= v)) a = m; else b = m - 1; } return a; };
export function reperesDe(riwaya: string, s: number, v: number) {
  return { page: Math.min(604, rang(riwaya === 'warsh' ? WARSH.page : HAFS.page, s, v) + 1), juz: Math.min(30, rang(juzDe(riwaya), s, v) + 1), hizb: Math.min(60, Math.floor(rang(quartsDe(riwaya), s, v) / 4) + 1) };
}

// ۞ et ۩, dans la marge des mushafs : ۞ ouvre un quart de hizb (Hafs) ou un huitième (Warsh), jamais en tête de sourate ; ۩ ferme un
// verset de prosternation (15 en Hafs ; 11 en Warsh, selon l'école de Malik)
const SAJDA_HAFS = ['7:206', '13:15', '16:50', '17:109', '19:58', '22:18', '22:77', '25:60', '27:26', '32:15', '38:24', '41:38', '53:62', '84:21', '96:19'];
const RUB = { hafs: new Set(HAFS.quart.filter(([, v]) => v > 1).map(([s, v]) => `${s}:${v}:0`)), warsh: new Set(MARQUES.rub.map(([s, v, k]) => `${s}:${v}:${k}`)) };
const SAJDA = { hafs: new Set(SAJDA_HAFS), warsh: new Set(MARQUES.sajda.map(([s, v]) => `${s}:${v}`)) };
/** ۞ devant ce mot (k : sa place dans le verset) ? */
export const rubAvant = (riwaya: string, s: number, v: number, k: number) => RUB[riwaya === 'warsh' ? 'warsh' : 'hafs'].has(`${s}:${v}:${k}`);
/** ۩ après ce mot, le dernier du verset ? */
export const sajdaApres = (riwaya: string, s: number, v: number, dernier: boolean) => dernier && SAJDA[riwaya === 'warsh' ? 'warsh' : 'hafs'].has(`${s}:${v}`);
