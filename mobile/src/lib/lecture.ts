// Un seul lecteur pour toute l'app : ta voix (le WAV du souffle) ou un imam (MP3 de quran.com).
// Pendant l'écoute, iOS est en mode enregistrement et envoie le son dans l'écouteur du haut, presque inaudible :
// on coupe donc le micro et on repasse en lecture seule avant de jouer.
import { AppState } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

let lecteur: AudioPlayer | null = null;
let horloge: ReturnType<typeof setInterval> | null = null;
let avantLecture: (() => void) | null = null;

// Ce qui joue, pour l'afficher partout : chargement, position, pause, et le mot que récite l'imam quand on a son minutage.
export interface Suivi { s: number; v: number; mots?: [number, number][] }   // instants (s) de début et fin de chaque mot
export interface EtatLecture {
  actif: boolean; charge: boolean; pause: boolean;
  position: number; debut: number; fin: number;      // secondes dans le fichier ; fin = fin demandée ou durée
  titre: string; suivi: Suivi | null; mot: number;   // mot en cours (index dans le verset), -1 sinon
}
const REPOS: EtatLecture = { actif: false, charge: false, pause: false, position: 0, debut: 0, fin: 0, titre: '', suivi: null, mot: -1 };
let etat = REPOS;
const abonnes = new Set<() => void>();
const changer = (e: Partial<EtatLecture>) => { etat = { ...etat, ...e }; abonnes.forEach((f) => f()); };
export const useLecture = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => etat);

// Chaque demande d'écoute a son numéro : une réponse du réseau arrivée trop tard (ou un arrêt entre-temps) ne joue plus rien.
// Jusqu'à la 1.2.9, toucher deux imams de suite faisait repartir le premier s'il répondait après le second.
let demande = 0;
/** une écoute va commencer (son adresse n'est pas encore connue) : le son en cours se tait tout de suite, le titre s'affiche */
export function annoncer(titre: string): number {
  avantLecture?.();
  liberer(false);
  changer({ actif: true, charge: true, titre });
  return ++demande;
}
/** cette demande est toujours la dernière */
export const encoreVoulue = (n: number) => n === demande;
/** la demande a échoué (pas de connexion) : rien ne joue, le lecteur se referme */
export function abandonner(n: number) { if (n === demande) { demande++; changer(REPOS); } }

let resoudre: ((fini: boolean) => void) | null = null;   // jouerEnEntier attend la fin de la lecture en cours
let finCourante: Promise<boolean> = Promise.resolve(false);
function liberer(fini: boolean) {
  if (horloge) clearInterval(horloge);
  horloge = null;
  try { lecteur?.remove(); } catch { /* déjà libéré */ }
  lecteur = null;
  const r = resoudre; resoudre = null;
  changer(REPOS);
  r?.(fini);
}

export function pauseLecture() { if (lecteur && etat.actif && !etat.pause) { lecteur.pause(); changer({ pause: true }); } }
export function reprendreLecture() {
  if (!lecteur || !etat.actif || !etat.pause) return;
  if (etat.fin && lecteur.currentTime >= etat.fin - 0.05) lecteur.seekTo(etat.debut);
  lecteur.play(); changer({ pause: false });
}
export const basculerPause = () => (etat.pause ? reprendreLecture() : pauseLecture());
/** aller à t secondes (dans les bornes du passage) */
export function chercherLecture(t: number) { if (lecteur) { const x = Math.min(Math.max(t, etat.debut), etat.fin || t); lecteur.seekTo(x); changer({ position: x }); } }

/** appelé avant chaque lecture (la récitation s'y branche pour couper le micro) */
export function avantDeJouer(f: (() => void) | null) { avantLecture = f; }

export function arreterLecture() { demande++; liberer(false); }
/** avant un enregistrement : la lecture s'arrête, et la récitation rend le micro si elle écoutait */
export function libererMicro() { demande++; liberer(false); avantLecture?.(); }

function charge(l: AudioPlayer): Promise<void> {
  return new Promise((ok, ko) => {
    if (l.isLoaded) return ok();
    const fin = setTimeout(() => { sub.remove(); if (l.isLoaded) ok(); else ko(new Error('son introuvable')); }, 8000);
    const sub = l.addListener('playbackStatusUpdate', (s) => { if (s.isLoaded) { clearTimeout(fin); sub.remove(); ok(); } });
  });
}

/** le dossier de l'app change à chaque installation : un ancien chemin absolu est retrouvé par le nom du fichier */
function retrouver(uri: string): string {
  if (!uri.startsWith('file://')) return uri;
  try {
    if (new File(uri).exists) return uri;
    const nom = uri.split('/').pop()!;
    for (const f of [new File(Paths.document, 'souffles', nom), new File(Paths.cache, nom)]) if (f.exists) return f.uri;
  } catch { /* on tente l'original */ }
  return uri;
}

/** sortie vers le haut-parleur : l'écoute laisse iOS en « enregistrement, mesure », sans aucune sortie de son.
 *  On coupe la session, on passe en lecture seule, on la réactive. */
async function sessionLecture() {
  try { await setIsAudioActiveAsync(false); } catch { /* session déjà coupée */ }
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'doNotMix' });
  await setIsAudioActiveAsync(true);
}

/** joue uri de debut à fin (secondes) ; sans fin, jusqu'au bout. info : titre affiché et suivi des mots du verset */
export async function jouer(uri: string, debut = 0, fin: number | null = null, vitesse = 1, info?: { titre?: string; suivi?: Suivi }) {
  avantLecture?.();
  arreterLecture();
  const moi = demande;
  finCourante = new Promise((r) => { resoudre = r; });
  changer({ actif: true, charge: true, pause: false, position: debut, debut, fin: fin ?? 0, titre: info?.titre ?? '', suivi: info?.suivi ?? null, mot: -1 });
  try { await sessionLecture(); } catch (e) { if (__DEV__) console.log('[salam] session audio', e); }
  if (moi !== demande) return;   // une autre écoute (ou un arrêt) est passée devant pendant l'ouverture de la session
  const l = createAudioPlayer(retrouver(uri));
  if (lecteur) { try { lecteur.remove(); } catch { /* déjà libéré */ } }   // deux appuis rapprochés : l'autre lecteur ne doit pas rester en mémoire
  lecteur = l;
  try { await charge(l); } catch (e) { if (lecteur === l) liberer(false); throw e; }
  if (lecteur !== l) { try { l.remove(); } catch { /* déjà libéré */ } return; }   // une autre lecture a commencé entre-temps
  if (vitesse !== 1) { l.shouldCorrectPitch = true; l.setPlaybackRate(vitesse); }
  if (debut > 0) await l.seekTo(debut);
  l.volume = 1;
  l.play();
  if (__DEV__) console.log('[salam] joue', uri, debut.toFixed(2), fin?.toFixed(2) ?? 'fin', `${(l.duration || 0).toFixed(1)} s`);
  changer({ charge: false, fin: fin ?? (l.duration || 0) });
  // expo-audio n'envoie pas toujours didJustFinish : la fin se lit sur la position, ou sur un arrêt qui n'est pas une pause
  // La voix de l'imam va souvent jusqu'au bout du fichier : couper avant, c'est lui manger sa dernière lettre.
  let aJoue = false, arretDepuis = 0;
  horloge = setInterval(() => {
    if (lecteur !== l) return;
    try {
      const t = l.currentTime, duree = l.duration || 0;
      if (!etat.fin && duree) changer({ fin: duree });
      if (fin != null && t >= fin) { l.pause(); return liberer(true); }
      if (duree > 0 && (t >= duree - 0.02 || (aJoue && !l.playing && !etat.pause && t >= duree - 0.4))) return liberer(true);
      if (l.playing) { aJoue = true; arretDepuis = 0; }
      else if (AppState.currentState === 'background') arretDepuis = 0;   // mis en pause par le téléphone, il reprendra au retour : ce n'est pas la fin
      else if (aJoue && !etat.pause) { arretDepuis ||= Date.now(); if (Date.now() - arretDepuis > 800) return liberer(true); }
      const ms = etat.suivi?.mots;
      let mot = -1;
      if (ms) for (let k = 0; k < ms.length; k++) if (ms[k] && ms[k][0] <= t + 0.05) mot = k;
      if (Math.abs(t - etat.position) > 0.05 || mot !== etat.mot) changer({ position: t, mot });
    } catch { liberer(false); }
  }, 120);
}

/** joue comme jouer(), et rend la main quand le passage est fini (true) ou a été coupé par une autre lecture (false) */
export async function jouerEnEntier(uri: string, debut = 0, fin: number | null = null, vitesse = 1, info?: { titre?: string; suivi?: Suivi }): Promise<boolean> {
  const j = jouer(uri, debut, fin, vitesse, info);
  const p = finCourante;               // créée avant le premier await de jouer : c'est bien celle de cette lecture
  await j;
  return p;
}

/** le mot que récite l'imam, sous forme "s:v:k" ("" sinon) : ne redessine que quand il change, pas à chaque instant */
export const useMotLu = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
  () => (etat.actif && etat.suivi && etat.mot >= 0 ? `${etat.suivi.s}:${etat.suivi.v}:${etat.mot}` : ''));
