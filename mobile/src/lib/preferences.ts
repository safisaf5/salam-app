// Préférences partagées entre écrans (sourate, niveau, imam de référence), gardées sur le téléphone d'un lancement à l'autre.
import { ecrireJSON, lireJSON } from './stockage';
import { useSyncExternalStore } from 'react';
import { appliquerTheme } from '../theme';

import type { Niveau as N } from '../moteur/niveaux';
/** 'auto' : chaque passage a son niveau (progression) ; 1-5 : niveau fixe partout */
export type Niveau = 'auto' | N;
export type Affichage = 'livre' | 'continu' | 'versets' | 'traduction';
export type Riwaya = 'hafs' | 'warsh';
interface Prefs { sourate: number; niveau: Niveau; recitant: string; recitantWarsh?: string; taille: number; affichage: Affichage; riwaya: Riwaya; arabe: boolean; traduction: boolean; phonetique?: boolean; theme?: string; accent?: string | null; rouge?: string | null; garderFautes: boolean; proposerGarder?: boolean; tajwid: boolean; lectureAuto: boolean; maqams?: boolean;
  /** dernier verset vu, pour rouvrir l'app au même endroit (numéroté dans la lecture en cours) */
  place?: { s: number; v: number; riwaya: Riwaya };
  reprise?: { s: number; v: number; quand: number; riwaya?: Riwaya } }

let prefs: Prefs = { sourate: 1, niveau: 'auto', recitant: 'husary', taille: 28, affichage: 'continu', riwaya: 'hafs', arabe: true, traduction: true, garderFautes: true, tajwid: false, lectureAuto: true };
prefs = { ...prefs, ...lireJSON<Partial<typeof prefs>>('preferences.json') };
// une sourate qui n'existe pas (lien mal recopié jusqu'à la 1.2.7, sauvegarde abîmée) faisait planter l'écran à chaque ouverture
if (!(Number.isInteger(prefs.sourate) && prefs.sourate >= 1 && prefs.sourate <= 114)) { prefs.sourate = 1; delete prefs.place; }
if ((prefs.affichage as string) === 'pages') prefs.affichage = 'livre';  // ancien réglage « Pages du mushaf »
// anciens niveaux (18.12) : apprenant → progression automatique, strict → Professeur
if ((prefs.niveau as string) === 'apprenant') prefs.niveau = 'auto';
if ((prefs.niveau as string) === 'strict') prefs.niveau = 5;

appliquerTheme(prefs.theme ?? 'zellige', prefs.accent, prefs.rouge);

const abonnes = new Set<() => void>();
function changer(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p };
  ecrireJSON('preferences.json', prefs);
  abonnes.forEach((f) => f());
}
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };

export const choisirSourate = (n: number) => { cible = null; changer({ sourate: n }); };
export const choisirNiveau = (n: Niveau) => changer({ niveau: n });
// un imam par lecture : en Warsh on compare avec un récitant Warsh
export const choisirRecitant = (id: string) => changer(id.endsWith('-warsh') ? { recitantWarsh: id } : { recitant: id });
export const TAILLES = [22, 25, 28, 32, 36, 40, 46];
export const choisirTaille = (t: number) => changer({ taille: t });
export const choisirAffichage = (a: Affichage) => changer({ affichage: a });

export const useSourate = () => useSyncExternalStore(abonner, () => prefs.sourate);
export const useNiveau = () => useSyncExternalStore(abonner, () => prefs.niveau);
export const choisirGarderFautes = (v: boolean) => changer({ garderFautes: v });
export const choisirTajwid = (v: boolean) => changer({ tajwid: v });
export const useTajwid = () => useSyncExternalStore(abonner, () => prefs.tajwid === true);
/** les maqams : éteints au départ, les savants ne sont pas d'accord sur leur usage */
export const choisirMaqams = (v: boolean) => changer({ maqams: v });
export const useMaqams = () => useSyncExternalStore(abonner, () => prefs.maqams === true);
export const choisirProposerGarder = (v: boolean) => changer({ proposerGarder: v });
export const useProposerGarder = () => useSyncExternalStore(abonner, () => prefs.proposerGarder !== false);
export const useGarderFautes = () => useSyncExternalStore(abonner, () => prefs.garderFautes !== false);
export const useRecitant = () => useSyncExternalStore(abonner, () => (prefs.riwaya === 'warsh' ? prefs.recitantWarsh ?? 'abdulbasit-warsh' : prefs.recitant));
export const useTaille = () => useSyncExternalStore(abonner, () => prefs.taille);
export const useAffichage = () => useSyncExternalStore(abonner, () => prefs.affichage);
export const choisirRiwaya = (r: Riwaya) => changer({ riwaya: r });
export const riwayaChoisie = () => prefs.riwaya;
export const useRiwaya = () => useSyncExternalStore(abonner, () => prefs.riwaya);
/** reconnaître Hafs ou Warsh au début de chaque récitation */
export const useLectureAuto = () => useSyncExternalStore(abonner, () => prefs.lectureAuto !== false);
export const choisirLectureAuto = (b: boolean) => changer({ lectureAuto: b });
// prière (Tarawih) : verset où l'imam s'est arrêté, pour reprendre la rak‘a ou le soir suivant
// v est numéroté dans la lecture où la prière a été suivie (riwaya), à convertir si l'on ouvre l'autre
export const noterReprise = (s: number, v: number, riwaya: Riwaya) => changer({ reprise: { s, v, quand: Date.now(), riwaya } });
export const useReprise = () => useSyncExternalStore(abonner, () => prefs.reprise ?? null);

// Verset où ouvrir le lecteur (choisi dans la liste des juz ou des hizb) ; pas gardé d'un lancement à l'autre.
// Au lancement, c'est le dernier verset lu.
let cible: { s: number; v: number } | null = prefs.place && prefs.place.s === prefs.sourate && prefs.place.riwaya === prefs.riwaya && prefs.place.v > 1
  ? { s: prefs.place.s, v: prefs.place.v } : null;
export const noterPlace = (s: number, v: number) => {
  const x = prefs.place;
  if (s !== prefs.sourate || (x && x.s === s && x.v === v && x.riwaya === prefs.riwaya)) return;
  changer({ place: { s, v, riwaya: prefs.riwaya } });
};
let versionCible = 0;
export const allerA = (s: number, v: number) => { cible = { s, v }; versionCible++; changer({ sourate: s }); };
/** change à chaque demande : un verset de la sourate déjà ouverte ne change pas la sourate, l'écran doit le savoir */
export const useVersionCible = () => useSyncExternalStore(abonner, () => versionCible);
export const cibleDe = (s: number) => (cible && cible.s === s ? cible.v : null);
export const oublierCible = () => { cible = null; };

// affichage Traduction : ce qu'on montre sous chaque verset
export type Ligne = 'arabe' | 'phonetique' | 'traduction';
export const basculer = (l: Ligne) => changer({ [l]: !prefs[l] } as Partial<Prefs>);
export const useLignes = () => {
  const arabe = useSyncExternalStore(abonner, () => prefs.arabe);
  const traduction = useSyncExternalStore(abonner, () => prefs.traduction);
  // la translittération a été retirée (la phonétique dit la même chose, et plus) : qui l'avait gardée voit la phonétique
  const phonetique = useSyncExternalStore(abonner, () => prefs.phonetique ?? (prefs as { translit?: boolean }).translit === true);
  return { arabe, phonetique, traduction };
};

// Personnalisation : thème de couleurs, couleur principale et couleur des fautes (null : celles du thème)
export const choisirTheme = (o: { theme?: string; accent?: string | null; rouge?: string | null }) => {
  const n = { theme: o.theme ?? prefs.theme ?? 'zellige', accent: o.accent !== undefined ? o.accent : prefs.accent ?? null, rouge: o.rouge !== undefined ? o.rouge : prefs.rouge ?? null };
  if (o.theme && o.accent === undefined) n.accent = null;   // nouveau thème : sa propre couleur principale
  appliquerTheme(n.theme, n.accent, n.rouge);
  changer(n);
};
export const useTheme = () => useSyncExternalStore(abonner, () => `${prefs.theme ?? 'zellige'}|${prefs.accent ?? ''}|${prefs.rouge ?? ''}`);
