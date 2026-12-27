// Icônes au trait, dessinées ici (pas de jeu d'icônes générique).
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from '../theme';

type P = { taille?: number; couleur?: string };
const base = (t: number, c: string) => ({ width: t, height: t, viewBox: '0 0 24 24', fill: 'none', stroke: c, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export const Menu = ({ taille = 24, couleur = '#13302e' }: P) => <Svg {...base(taille, couleur)}><Path d="M4 7h16M4 12h16M4 17h16" /></Svg>;
export const Chevron = ({ taille = 16, couleur = '#13302e' }: P) => <Svg {...base(taille, couleur)}><Path d="M7 10l5 5 5-5" /></Svg>;
export const Reglages = ({ taille = 24, couleur = '#13302e' }: P) => <Svg {...base(taille, couleur)}><Path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><Circle cx="16" cy="7" r="2" /><Circle cx="8" cy="17" r="2" /></Svg>;
export const Micro = ({ taille = 28, couleur = '#fff' }: P) => <Svg {...base(taille, couleur)}><Rect x="9" y="3" width="6" height="11" rx="3" /><Path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Svg>;
/** triangle de lecture, posé sur un rond de la couleur principale : sombre en Nuit, où cette couleur est claire */
export const Lecture = ({ taille = 16, couleur = C.sombre ? C.fond : '#fff' }: P) => <Svg width={taille} height={taille} viewBox="0 0 24 24"><Path d="M7 4l13 8-13 8z" fill={couleur} /></Svg>;
export const Fermer = ({ taille = 22, couleur = '#13302e' }: P) => <Svg {...base(taille, couleur)}><Path d="M6 6l12 12M18 6L6 18" /></Svg>;
/** ruban de signet */
export const Signet = ({ taille = 22, couleur = '#13302e', plein = false }: P & { plein?: boolean }) => <Svg {...base(taille, couleur)}><Path d="M7 4h10v16l-5-4-5 4z" fill={plein ? couleur : 'none'} /></Svg>;
