import { teintesPour } from './moteur/tajwid';
// Style « verre » (1.3, choisi le 01.01.2027 sur des maquettes) : le jour, le zellige bleu et blanc sous du verre clair ;
// la nuit, le Coran bleu de Kairouan, parchemin indigo et encre d'or. Le verre va sur les barres, les boutons et les feuilles ;
// le texte du Coran reste toujours sur une page unie. Hanken Grotesk pour l'interface.
export type Couleurs = typeof ZELLIGE;
const ZELLIGE = {
  fond: '#ffffff', fondDoux: '#f0f4fc', encre: '#14213d', texte: '#14213d', doux: '#45506d', pale: '#7d88a3', trait: '#dfe5f1',
  cobalt: '#1f4fa3', cobaltClair: '#dbe5f8', cobaltTexte: '#c9d6f0',
  faute: '#cf222e', fauteTexte: '#a40e26', fauteFond: '#fdeaea',
  conseil: '#e0a100', conseilTexte: '#7a5600', conseilFond: '#fff8e1', attenduFond: '#e6eefb',
  /** fond des menus, et panneaux posés dessus */
  fondMenu: '#eef2fa', panneau: '#ffffff', panneauBord: '#ffffff',
  /** verre sans flou natif : sa teinte, sa version presque pleine (quand rien ne peut être flouté), son bord */
  verre: 'rgba(255,255,255,0.66)', verrePlein: 'rgba(255,255,255,0.95)', verreBord: 'rgba(255,255,255,0.95)', ombre: '#14213d',
  /** mosaïque des en-têtes : étoiles, croix, cœurs ; en sombre, seulement des traits d'or */
  zellige: ['#1f4fa3', '#2a5db5', '#1b4690', '#2f6b8f'], zelligeCroix: '#dfe8f7', zelligeCoeur: '#f4e7c3',
  sombre: false,
};
const CORAN_BLEU: Couleurs = {
  fond: '#16273f', fondDoux: '#213755', encre: '#f3ead2', texte: '#f3ead2', doux: '#c3cbdb', pale: '#93a0ba', trait: '#34496a',
  cobalt: '#e0bd6a', cobaltClair: '#454a48', cobaltTexte: '#8a7c55',
  faute: '#ff9d94', fauteTexte: '#ffb3ab', fauteFond: '#473a4b',
  // l'or est déjà la couleur des mots justes : les conseils passent au turquoise
  conseil: '#7fd1c7', conseilTexte: '#a5e3da', conseilFond: '#204253', attenduFond: '#3b4450',
  fondMenu: '#122136', panneau: '#1c304d', panneauBord: '#3a4a60',
  verre: 'rgba(40,64,98,0.62)', verrePlein: 'rgba(30,51,80,0.97)', verreBord: 'rgba(224,200,140,0.34)', ombre: '#000000',
  zellige: ['#1d3454', '#1d3454', '#1d3454', '#1d3454'], zelligeCroix: '#16273f', zelligeCoeur: '#c9a24a',
  sombre: true,
};
// Thèmes de l'espace Personnalisation. « cobalt » est la couleur principale de chaque thème.
export const THEMES: { id: string; nom: string; texte: string; c: Couleurs }[] = [
  { id: 'zellige', nom: 'Zellige', texte: 'Blanc et cobalt, mosaïque bleue', c: ZELLIGE },
  { id: 'nuit', nom: 'Coran bleu', texte: 'Indigo et or, pour lire le soir', c: CORAN_BLEU },
  { id: 'papier', nom: 'Papier', texte: 'Page de mushaf ivoire, encre brune, vert', c: { ...ZELLIGE,
    fond: '#fbf8f1', fondDoux: '#f2ede1', encre: '#2a2016', texte: '#2a2016', doux: '#5f5446', pale: '#857a69', trait: '#e4dccb',
    cobalt: '#1d6b4b', cobaltClair: '#d9eadf', cobaltTexte: '#bcd7c6',
    faute: '#c0392b', fauteTexte: '#962d22', fauteFond: '#fbecea',
    conseil: '#c98a00', conseilTexte: '#6e4c00', conseilFond: '#fbf1d9', attenduFond: '#e8f1ea',
    fondMenu: '#f2ede1', panneau: '#fffdf8', panneauBord: '#fffdf8', verre: 'rgba(255,252,244,0.7)', verrePlein: 'rgba(255,252,244,0.96)', verreBord: 'rgba(255,253,248,0.95)', ombre: '#2a2016',
    zellige: ['#1d6b4b', '#2c7d5b', '#195c41', '#8a6d1f'], zelligeCroix: '#efe7d5', zelligeCoeur: '#e9cf8a' } },
  { id: 'emeraude', nom: 'Émeraude', texte: 'Blanc et vert profond', c: {
    ...ZELLIGE, encre: '#10261c', texte: '#10261c', doux: '#46594f', pale: '#71857a', cobalt: '#0d7049', cobaltClair: '#e0f3ea', cobaltTexte: '#b4dcc8',
    fondDoux: '#eff7f3', trait: '#dbe9e1', attenduFond: '#e6f4ec', fondMenu: '#eaf4ee', zellige: ['#0f7a4f', '#1c8a5d', '#0b6641', '#1f4fa3'], zelligeCroix: '#dcefe5' } },
  { id: 'contraste', nom: 'Contraste fort', texte: 'Noir sur blanc, pour bien voir', c: {
    ...ZELLIGE, encre: '#000000', texte: '#000000', doux: '#262626', pale: '#5c5c5c', trait: '#8a8a8a', cobalt: '#0033cc',
    faute: '#b00000', fauteTexte: '#8a0000', conseil: '#a86b00', conseilTexte: '#5a3900',
    fondMenu: '#ffffff', panneauBord: '#5c5c5c', verre: 'rgba(255,255,255,0.97)', verrePlein: '#ffffff', verreBord: '#5c5c5c', zellige: ['#0033cc', '#0033cc', '#0033cc', '#0033cc'], zelligeCroix: '#ffffff' } },
];
/** thème « automatique » : lequel selon le réglage clair ou sombre du téléphone */
export const themeDuMoment = (id: string, sombre: boolean) => (id === 'auto' ? (sombre ? 'nuit' : 'zellige') : id);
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
  // de même pour les fautes : « framboise » choisi le jour ne se lisait plus la nuit
  if (rouge && t.c.sombre) rouge = eclaircir(rouge, 0.55, '#ffffff');
  // la mosaïque suit la couleur principale choisie
  if (accent && !t.c.sombre) Object.assign(C, { zellige: [accent, eclaircir(accent, 0.12, '#ffffff'), eclaircir(accent, 0.14, '#000000'), eclaircir(accent, 0.25, '#ffffff')] });
  if (accent) Object.assign(C, { cobalt: accent, cobaltClair: eclaircir(accent, t.c.sombre ? 0.88 : 0.93, C.fond), cobaltTexte: eclaircir(accent, t.c.sombre ? 0.6 : 0.75, C.fond), attenduFond: eclaircir(accent, t.c.sombre ? 0.8 : 0.9, C.fond) });
  if (rouge) Object.assign(C, { faute: rouge, fauteTexte: t.c.sombre ? eclaircir(rouge, 0.3, '#ffffff') : eclaircir(rouge, 0.25, '#000000'), fauteFond: eclaircir(rouge, t.c.sombre ? 0.8 : 0.92, C.fond) });
}
export const POLICE_CORAN = 'AmiriQuran';
// texte Warsh du Complexe du roi Fahd : il utilise des lettres maghrébines (U+0870…) qu'Amiri ne dessine pas
export const POLICE_WARSH = 'UthmanicWarsh';
export const policeDe = (riwaya: string) => (riwaya === 'warsh' ? POLICE_WARSH : POLICE_CORAN);
export const P = { normal: 'Hanken-Regular', demi: 'Hanken-SemiBold', gras: 'Hanken-Bold' };
export const chiffresArabes = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
/** place que prend la barre de verre en bas des trois onglets du menu */
export const BARRE_ONGLETS = 96;
