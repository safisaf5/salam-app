// Les pages colorées du mushaf (polices QCF V4, format COLR) portent leurs couleurs en elles : un noir fixe, illisible la nuit, et
// des teintes qui n'étaient pas celles de la légende des Réglages. On réécrit la police avant de la charger : le texte prend la
// couleur demandée à l'affichage (il redevient clair la nuit, et bleu quand un mot est juste), les règles prennent nos teintes.
// Vérifié mot par mot sur 419 pages contre les règles de l'app (01.01.2027) : 3 madd de 6 temps, 9 madd de 4 à 5, 4 madd de 2, 4
// ou 6, 5 madd de 2, 6 ghunna, 7 lettre emphatique, 8 qalqala, 1 2 15 lettre muette ; 0 13 14 le texte, 10 à 12 le numéro du verset.
export interface Teintes { lazim: string; wajib: string; jaiz: string; deux: string; ghunna: string; tafkhim: string; qalqala: string; muet: string; fleuron: string }
const TEXTE = [0, 10, 13, 14], FOND_NUMERO = 12, COULEUR_DU_TEXTE = 0xffff;

/** teintes : null pour une page sans couches de couleur, dessinée comme une police ordinaire. Il le faut en par cœur : Android dessine
 *  une couche « couleur du texte » même quand ce texte est transparent, et les mots cachés se lisaient (vu le 01.01.2027).
 *  nom : quatre lettres, pour que deux versions d'une même page puissent être chargées ensemble */
export function repeindre(source: Uint8Array, t: Teintes | null, nom: string): Uint8Array {
  const o = source.slice(), v = new DataView(o.buffer), tables: Record<string, number> = {};
  for (let i = 0; i < v.getUint16(4); i++) { const e = 12 + 16 * i; tables[String.fromCharCode(o[e], o[e + 1], o[e + 2], o[e + 3])] = v.getUint32(e + 8); }
  const { COLR, CPAL, name } = tables;
  if (COLR == null || CPAL == null || name == null || v.getUint16(COLR) !== 0) return o;
  // sous un autre nom, les deux tables de couleur sont ignorées : restent les contours simples des mêmes lettres
  if (!t) for (let i = 0; i < v.getUint16(4); i++) { const e = 12 + 16 * i, nom4 = String.fromCharCode(...o.slice(e, e + 4)); if (nom4 === 'COLR' || nom4 === 'CPAL') o[e + 3] = 'X'.charCodeAt(0); }
  // les couches du texte suivent la couleur donnée à l'affichage
  const couches = COLR + v.getUint32(COLR + 8);
  for (let i = 0; i < v.getUint16(COLR + 12); i++) if (t && TEXTE.includes(v.getUint16(couches + 4 * i + 2))) v.setUint16(couches + 4 * i + 2, COULEUR_DU_TEXTE);
  // la première palette est celle que dessinent iOS et Android
  const couleurs = CPAL + v.getUint32(CPAL + 8) + 4 * v.getUint16(CPAL + 12);
  const mettre = (i: number, hex: string, opaque = 255) => { const n = parseInt(hex.slice(1), 16); o.set([n & 255, (n >> 8) & 255, n >> 16, opaque], couleurs + 4 * i); };
  if (t) ([[1, t.muet], [2, t.muet], [15, t.muet], [3, t.lazim], [9, t.wajib], [4, t.jaiz], [5, t.deux], [6, t.ghunna], [7, t.tafkhim], [8, t.qalqala], [11, t.fleuron]] as [number, string][]).forEach(([i, c]) => mettre(i, c));
  if (t) mettre(FOND_NUMERO, '#000000', 0);
  // le nom interne (6, PostScript) : iOS refuse deux polices du même nom
  const textes = name + v.getUint16(name + 4);
  for (let i = 0; i < v.getUint16(name + 2); i++) {
    const e = name + 6 + 12 * i;
    if (v.getUint16(e + 6) !== 6) continue;
    const pas = v.getUint16(e) === 1 ? 1 : 2, d = textes + v.getUint16(e + 10);
    for (let k = 0; k < 4 && (k + 1) * pas <= v.getUint16(e + 8); k++) o[d + k * pas + pas - 1] = nom.charCodeAt(k);
  }
  return o;
}
