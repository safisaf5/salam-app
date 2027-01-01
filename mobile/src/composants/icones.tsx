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
/** livre ouvert : le Coran */
export const Livre = ({ taille = 24, couleur = '#14213d' }: P) => <Svg {...base(taille, couleur)}><Path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V19.500" /></Svg>;
/** chemin et ses étapes : le parcours */
export const Parcours = ({ taille = 24, couleur = '#14213d' }: P) => <Svg {...base(taille, couleur)}><Path d="M6 20c5 0 3-7 7-7s3-7 7-7" /><Circle cx="5" cy="20" r="1.600" /><Circle cx="13" cy="13" r="1.600" /><Path d="M20 2.500l2.500 3.500-2.500 3.500-2.500-3.500z" /></Svg>;
/** œil barré : le texte caché */
export const Cache = ({ taille = 24, couleur = '#14213d' }: P) => <Svg {...base(taille, couleur)}><Path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM4.500 19.500l15-15" /></Svg>;
/** boucle : écouter puis redire */
export const Boucle = ({ taille = 24, couleur = '#14213d' }: P) => <Svg {...base(taille, couleur)}><Path d="M5 11a7 7 0 0 1 12-4.500L19 8.500M19 4v4.500h-4.500M19 13a7 7 0 0 1-12 4.500L5 15.500M5 20v-4.500h4.500" /></Svg>;
/** mihrab : la prière */
export const Mihrab = ({ taille = 24, couleur = '#14213d' }: P) => <Svg {...base(taille, couleur)}><Path d="M4.500 20V10.500C4.500 7 8 5.500 12 3c4 2.500 7.500 4 7.500 7.500V20M9 20v-6a3 3 0 0 1 6 0v6M3 20h18" /></Svg>;
export const Loupe = ({ taille = 22, couleur = '#14213d' }: P) => <Svg {...base(taille, couleur)}><Circle cx="10.500" cy="10.500" r="6" /><Path d="M15 15l5 5" /></Svg>;
/** flèche vers la droite d'une ligne qui ouvre un écran */
export const Vers = ({ taille = 18, couleur = C.pale }: P) => <Svg {...base(taille, couleur)}><Path d="M9 5l7 7-7 7" /></Svg>;
