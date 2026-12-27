// L'habitude choisie au premier lancement : pourquoi on vient (apprendre, mieux réciter, réviser), à quel moment de la
// journée, et combien de minutes. Le moment est accroché à une prière (« après Fajr ») : un plan « quand X, je fais Y »
// tient bien mieux qu'une intention vague (Gollwitzer). Un rappel local par jour à l'heure choisie ; rien ne part.
import { ecrireJSON, lireJSON } from './stockage';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';

export type Objectif = 'apprendre' | 'reciter' | 'reviser';
export type Ancre = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'coucher';
export const ANCRES: { v: Ancre; nom: string; heure: number }[] = [
  { v: 'fajr', nom: 'Après Fajr', heure: 7 }, { v: 'dhuhr', nom: 'Après Dhuhr', heure: 13 },
  { v: 'asr', nom: 'Après ‘Asr', heure: 16 }, { v: 'maghrib', nom: 'Après Maghrib', heure: 18 },
  { v: 'isha', nom: 'Après ‘Isha', heure: 20 }, { v: 'coucher', nom: 'Avant de dormir', heure: 22 },
];
export interface Habitude { accueilFait: boolean; objectif?: Objectif; ancre?: Ancre; heure?: number; minutes?: number; rappel?: boolean }

const garde = lireJSON<Partial<Habitude>>('habitude.json');
let etat: Habitude = { accueilFait: false, ...garde };
// installée avant le premier lancement guidé : quelqu'un qui a déjà des séances ne le revoit pas. Sinon l'état s'écrit tout de
// suite : l'app fermée au milieu de l'accueil le remontre, alors que les réglages, eux, existent déjà
try { if (!garde) { etat.accueilFait = new File(Paths.document, 'preferences.json').exists; ecrireJSON('habitude.json', etat); } } catch { /* rien */ }

const abonnes = new Set<() => void>();
export function changerHabitude(h: Partial<Habitude>) {
  etat = { ...etat, ...h };
  ecrireJSON('habitude.json', etat);
  abonnes.forEach((f) => f());
  planifierRappel();
}
export const habitude = () => etat;
export const useHabitude = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => etat);
export const nomAncre = (a?: Ancre) => ANCRES.find((x) => x.v === a)?.nom ?? 'Chaque jour';

/** un rappel par jour, à l'heure du moment choisi. Les appels se suivent pour ne pas créer deux rappels quotidiens. */
let file: Promise<void> = Promise.resolve();
const planifierRappel = () => { file = file.then(planifierMaintenant); return file; };
setTimeout(() => planifierRappel(), 0);   // au lancement (sauvegarde restaurée, notifications perdues)
async function planifierMaintenant() {
  try {
    const deja = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(deja.filter((n) => n.content.data?.habitude).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!etat.rappel || etat.heure == null) return;
    const ancre = etat.ancre ? nomAncre(etat.ancre).toLowerCase() : 'maintenant';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${nomAncre(etat.ancre)} : ${etat.minutes ?? 5} minutes de Coran`,
        body: etat.objectif === 'reviser' ? 'Une sourate que tu connais, par cœur, avant qu’elle ne s’efface.'
          : etat.objectif === 'reciter' ? 'Quelques versets à voix haute ; l’app relève ce qui reste à travailler.'
          : `C’est ton moment, ${ancre} : reprends là où tu en étais.`,
        data: { habitude: true },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: etat.heure, minute: 0 },
    });
  } catch (e) { console.warn('[salam] rappel du jour', e); }
}

export async function activerRappelHabitude(v: boolean) {
  if (v) { const p = await Notifications.requestPermissionsAsync(); if (!p.granted) return false; }
  changerHabitude({ rappel: v });
  return true;
}
