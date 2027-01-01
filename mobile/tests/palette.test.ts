// Pages colorées du mushaf : la police repeinte garde ses glyphes, le texte suit la couleur demandée, les règles prennent nos teintes.
import assert from 'node:assert/strict';
import { repeindre } from '../src/moteur/palette.ts';
import { MADD_DEUX, TEINTES, teintesPour } from '../src/moteur/tajwid.ts';
// une police minuscule : COLR (un glyphe, 16 couches), CPAL (2 palettes de 16), name (un nom PostScript en UTF-16)
const TETE = 12 + 3 * 16, colr = 14 + 6 + 16 * 4, cpal = 12 + 4 + 32 * 4, nom = 'QCF4001_COLOR-Regular', name = 6 + 12 + 2 * nom.length;
const b = new Uint8Array(TETE + colr + cpal + name), v = new DataView(b.buffer);
v.setUint32(0, 0x00010000); v.setUint16(4, 3);
[['COLR', TETE, colr], ['CPAL', TETE + colr, cpal], ['name', TETE + colr + cpal, name]].forEach(([t, o, l], i) => { const e = 12 + 16 * i; [...(t as string)].forEach((c, k) => { b[e + k] = c.charCodeAt(0); }); v.setUint32(e + 8, o as number); v.setUint32(e + 12, l as number); });
let o = TETE; v.setUint16(o + 2, 1); v.setUint32(o + 4, 14); v.setUint32(o + 8, 20); v.setUint16(o + 12, 16); v.setUint16(o + 18, 16);
for (let i = 0; i < 16; i++) { v.setUint16(o + 20 + 4 * i, 100 + i); v.setUint16(o + 22 + 4 * i, i); }
o = TETE + colr; v.setUint16(o + 2, 16); v.setUint16(o + 4, 2); v.setUint16(o + 6, 32); v.setUint32(o + 8, 16); v.setUint16(o + 12, 0); v.setUint16(o + 14, 16); b.fill(255, o + 16, o + cpal);
o = TETE + colr + cpal; v.setUint16(o + 2, 1); v.setUint16(o + 4, 18); v.setUint16(o + 6, 3); v.setUint16(o + 12, 6); v.setUint16(o + 14, 2 * nom.length); [...nom].forEach((c, k) => { b[o + 18 + 2 * k + 1] = c.charCodeAt(0); });

for (const nuit of [false, true]) {
  teintesPour(nuit);
  const avant = b.slice(), r = repeindre(b, { ...TEINTES, deux: MADD_DEUX.c, fleuron: '#c9a24a' }, nuit ? 'NUIT' : 'JOUR'), w = new DataView(r.buffer);
  assert.deepEqual(b, avant, 'la source ne change pas'); assert.equal(r.length, b.length);
  const couche = (i: number) => w.getUint16(TETE + 22 + 4 * i), teinte = (i: number) => { const k = TETE + colr + 16 + 4 * i; return '#' + [r[k + 2], r[k + 1], r[k]].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  for (let i = 0; i < 16; i++) assert.equal(couche(i), [0, 10, 13, 14].includes(i) ? 0xffff : i);
  assert.equal(teinte(3), TEINTES.lazim); assert.equal(teinte(9), TEINTES.wajib); assert.equal(teinte(4), TEINTES.jaiz); assert.equal(teinte(6), TEINTES.ghunna); assert.equal(teinte(7), TEINTES.tafkhim); assert.equal(teinte(8), TEINTES.qalqala);
  assert.equal(r[TETE + colr + 16 + 4 * 12 + 3], 0, 'le fond du numéro est transparent');
  assert.equal(teinte(16), '#ffffff', 'les autres palettes restent');
  assert.equal(String.fromCharCode(...Array.from({ length: nom.length }, (_, k) => r[o + 18 + 2 * k + 1])), (nuit ? 'NUIT' : 'JOUR') + nom.slice(4));
}
// par cœur : plus de tables de couleur, les mêmes contours
const uni = repeindre(b, null, 'UNIE'), nomsDe = (x: Uint8Array) => [0, 1, 2].map((i) => String.fromCharCode(...x.slice(12 + 16 * i, 16 + 16 * i)));
assert.deepEqual(nomsDe(uni), ['COLX', 'CPAX', 'name']); assert.deepEqual(uni.slice(TETE, TETE + colr + cpal), b.slice(TETE, TETE + colr + cpal));
// toutes les teintes se lisent sur la page (4,5 pour un texte, 3 pour une lettre qui ne se prononce pas)
const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (x: string, y: string) => { const [p, q] = [lum(x), lum(y)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
teintesPour(true);
for (const [c, h] of [...Object.entries(TEINTES), ['deux', MADD_DEUX.c]]) assert.ok(contraste(h, '#1c2f4d') >= (c === 'muet' ? 3 : 4.5), `${c} la nuit : ${contraste(h, '#1c2f4d').toFixed(2)}`);
teintesPour(false);
console.log('palette ok (jour et nuit)');
