import { teintesPour } from './moteur/tajwid';
// Direction C « Zellige » (choisie le 15.12.2026) sur la disposition de Tarteel : blanc, encre bleu nuit, cobalt,
// faute rouge, conseil safran. Hanken Grotesk pour l'interface, Amiri Quran pour le texte.
export type Couleurs = typeof ZELLIGE;
const ZELLIGE = {
  fond: '#ffffff', fondDoux: '#f3f6fc', encre: '#14213d', texte: '#14213d', doux: '#4b5675', pale: '#9aa3b8', trait: '#dfe5f1',
  cobalt: '#1f4fa3', cobaltClair: '#dbe5f8', cobaltTexte: '#c9d6f0',
  faute: '#cf222e', fauteTexte: '#a40e26', fauteFond: '#fff0f0',
  conseil: '#e0a100', conseilTexte: '#7a5600', conseilFond: '#fff8e1', attenduFond: '#eaf0fb',
  sombre: false,
};
// Thèmes de l'espace Personnalisation (18.12.2026). « cobalt » est la couleur principale de chaque thème.
export const THEMES: { id: string; nom: string; texte: string; c: Couleurs }[] = [
  { id: 'zellige', nom: 'Zellige', texte: 'Blanc, encre bleu nuit, cobalt', c: ZELLIGE },
  { id: 'nuit', nom: 'Nuit', texte: 'Fond sombre pour lire le soir ou à la mosquée', c: {
    fond: '#0e1420', fondDoux: '#182131', encre: '#e9eef8', texte: '#e9eef8', doux: '#a9b4c9', pale: '#6b7890', trait: '#2a3548',
    cobalt: '#7ea6f2', cobaltClair: '#22314d', cobaltTexte: '#3a4f78',
    faute: '#ff6b6b', fauteTexte: '#ff9b9b', fauteFond: '#3a1c22',
    conseil: '#f2c14e', conseilTexte: '#f7d68a', conseilFond: '#3a3018', attenduFond: '#1c2a42', sombre: true } },
  { id: 'papier', nom: 'Papier', texte: 'Page de mushaf ivoire, encre brune, vert', c: {
    fond: '#fbf8f1', fondDoux: '#f2ede1', encre: '#2a2016', texte: '#2a2016', doux: '#5f5446', pale: '#a39886', trait: '#e4dccb',
    cobalt: '#1d6b4b', cobaltClair: '#d9eadf', cobaltTexte: '#bcd7c6',
    faute: '#c0392b', fauteTexte: '#962d22', fauteFond: '#fbecea',
    conseil: '#c98a00', conseilTexte: '#6e4c00', conseilFond: '#fbf1d9', attenduFond: '#e8f1ea', sombre: false } },
  { id: 'emeraude', nom: 'Émeraude', texte: 'Blanc et vert profond', c: {
    ...ZELLIGE, encre: '#10261c', texte: '#10261c', doux: '#46594f', cobalt: '#0f7a4f', cobaltClair: '#d5efe2', cobaltTexte: '#b4dcc8',
    fondDoux: '#f1f8f4', trait: '#dbe9e1', attenduFond: '#e6f4ec' } },
  { id: 'contraste', nom: 'Contraste fort', texte: 'Noir sur blanc, pour bien voir', c: {
    ...ZELLIGE, encre: '#000000', texte: '#000000', doux: '#262626', pale: '#5c5c5c', trait: '#8a8a8a', cobalt: '#0033cc',
    faute: '#b00000', fauteTexte: '#8a0000', conseil: '#a86b00', conseilTexte: '#5a3900' } },
];
export const ACCENTS = ['#1f4fa3', '#0f7a4f', '#7a3e9d', '#b5491c', '#0e7c86', '#3d3d3d'];
export const ROUGES = ['#cf222e', '#d9480f', '#c2255c'];
/** leur nom, pour VoiceOver et TalkBack */
export const NOMS_COULEURS: Record<string, string> = { '#1f4fa3': 'cobalt', '#0f7a4f': 'verte', '#7a3e9d': 'violette', '#b5491c': 'brique', '#0e7c86': 'bleu canard', '#3d3d3d': 'gris foncé', '#cf222e': 'rouge', '#d9480f': 'orange', '#c2255c': 'framboise' };

/** couleurs de l'app : un objet unique, modifié en place quand on change de thème (l'app est alors redessinée) */
export const C: Couleurs = { ...ZELLIGE };
const eclaircir = (hex: string, t: number, fond: string) => {   // mélange d'une couleur avec le fond (t : part du fond)
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [n(hex), n(fond)];
  return '#' + a.map((x, i) => Math.round(x * (1 - t) + b[i] * t).toString(16).padStart(2, '0')).join('');
};
export function appliquerTheme(id: string, accent?: string | null, rouge?: string | null) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0];
  Object.assign(C, t.c);
  teintesPour(t.c.sombre);
  // sur fond sombre, une couleur principale foncée ne se lirait ni en texte ni sous le texte sombre d'un bouton : on l'éclaircit
  if (accent && t.c.sombre) accent = eclaircir(accent, 0.5, '#ffffff');
  if (accent) Object.assign(C, { cobalt: accent, cobaltClair: eclaircir(accent, t.c.sombre ? 0.75 : 0.84, C.fond), cobaltTexte: eclaircir(accent, t.c.sombre ? 0.6 : 0.75, C.fond), attenduFond: eclaircir(accent, t.c.sombre ? 0.8 : 0.9, C.fond) });
  if (rouge) Object.assign(C, { faute: rouge, fauteTexte: t.c.sombre ? eclaircir(rouge, 0.3, '#ffffff') : eclaircir(rouge, 0.25, '#000000'), fauteFond: eclaircir(rouge, t.c.sombre ? 0.8 : 0.92, C.fond) });
}
export const POLICE_CORAN = 'AmiriQuran';
// texte Warsh du Complexe du roi Fahd : il utilise des lettres maghrébines (U+0870…) qu'Amiri ne dessine pas
export const POLICE_WARSH = 'UthmanicWarsh';
export const policeDe = (riwaya: string) => (riwaya === 'warsh' ? POLICE_WARSH : POLICE_CORAN);
export const P = { normal: 'Hanken-Regular', demi: 'Hanken-SemiBold', gras: 'Hanken-Bold' };
export const chiffresArabes = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
