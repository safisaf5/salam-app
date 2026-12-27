// Révisions espacées du par cœur, calées sur la courbe de l'oubli (Ebbinghaus) :
// une sourate récitée par cœur revient à réviser au bout de 1, 2, 4, 7, 15, 30, 60 puis 120 jours.
// Bien récitée, l'écart s'allonge d'une marche ; avec beaucoup de fautes, il recule de deux (on oubliait).
// Des notifications locales préviennent le jour venu ; rien ne quitte le téléphone.
import { ecrireJSON, lireJSON } from './stockage';
import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { publierWidget } from './widget';

export const ECARTS = [1, 2, 4, 7, 15, 30, 60, 120];
export interface Carte { s: number; etape: number; prochaine: number; derniere: number; note: number }
interface Etat { cartes: Record<number, Carte>; rappels: boolean; heure: number }

const SOURATES: { nom: string }[] = require('../donnees/sourates.json');
let etat: Etat = { cartes: {}, rappels: false, heure: 9 };
etat = { ...etat, ...lireJSON<Partial<Etat>>('revisions.json') };
publierWidget(Object.values(etat.cartes));
// au lancement : les rappels déjà programmés s'épuisent (30 jours au plus), on les refait
setTimeout(() => planifier(), 0);

const abonnes = new Set<() => void>();
function changer(e: Partial<Etat>) {
  etat = { ...etat, ...e };
  ecrireJSON('revisions.json', etat);
  abonnes.forEach((f) => f());
  planifier();
  publierWidget(Object.values(etat.cartes));
}
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };

/** note de 1 à 5 d'après la part de mots ratés (fautes et mots dévoilés) */
export function noter(recites: number, rates: number) {
  const x = rates / Math.max(1, recites);
  return x === 0 ? 5 : x < 0.03 ? 4 : x < 0.08 ? 3 : x < 0.15 ? 2 : 1;
}

/** à la fin d'une séance par cœur : la sourate revient plus ou moins tôt */
export function enregistrer(s: number, recites: number, rates: number, maintenant = Date.now()) {
  if (recites < 8) return null;          // trop peu récité pour juger
  const note = noter(recites, rates);
  const avant = etat.cartes[s];
  let etape = avant ? avant.etape : -1;
  // réciter avant l'échéance ne fait pas monter (sinon 8 récitations le même jour mènent à 120 jours) ; une erreur fait toujours descendre
  const enAvance = !!avant && maintenant < avant.prochaine;
  etape = note >= 4 ? (enAvance ? etape : etape + 1) : note === 3 ? Math.max(0, etape) : Math.max(0, etape - 2);
  etape = Math.min(ECARTS.length - 1, Math.max(0, etape));
  const jour = new Date(debutDuJour(maintenant)); jour.setDate(jour.getDate() + ECARTS[etape]);   // juste au changement d'heure
  const prochaine = enAvance && note >= 4 ? avant.prochaine : jour.getTime();
  const c: Carte = { s, etape, note, derniere: maintenant, prochaine };
  changer({ cartes: { ...etat.cartes, [s]: c } });
  return c;
}
export const oublier = (s: number) => { const c = { ...etat.cartes }; delete c[s]; changer({ cartes: c }); };

const debutDuJour = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** sourates à réviser aujourd'hui (ou en retard), la plus en retard d'abord */
export const aReviser = (maintenant = Date.now()) =>
  Object.values(etat.cartes).filter((c) => c.prochaine <= maintenant).sort((a, b) => a.prochaine - b.prochaine);
export const prochaines = () => Object.values(etat.cartes).sort((a, b) => a.prochaine - b.prochaine);

export const useRevisions = () => useSyncExternalStore(abonner, () => etat);

export async function activerRappels(v: boolean) {
  if (v) {
    const p = await Notifications.requestPermissionsAsync();
    if (!p.granted) return false;
  }
  changer({ rappels: v });
  return true;
}
export const choisirHeure = (h: number) => changer({ heure: h });

/** une notification par jour où des sourates arrivent à échéance, sur les 30 jours qui viennent (iOS en garde 64).
 *  Les appels se suivent : deux changements rapprochés ne doivent pas annuler puis programmer en même temps (doublons). */
let file: Promise<void> = Promise.resolve();
const planifier = () => { file = file.then(planifierMaintenant); return file; };
async function planifierMaintenant() {
  try {
    const deja = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(deja.filter((n) => n.content.data?.revision).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!etat.rappels) return;
    // à l'heure choisie le jour de l'échéance ; une sourate en retard, ou due aujourd'hui après l'heure passée,
    // est rappelée le lendemain (pas de notification surprise une minute après avoir ouvert l'app)
    const maintenant = Date.now();
    const aLHeure = (jour: number) => { const d = new Date(jour); d.setHours(etat.heure, 0, 0, 0); return d.getTime(); };
    const jours = new Map<number, number[]>();
    for (const c of Object.values(etat.cartes)) {
      let quand = aLHeure(Math.max(c.prochaine, debutDuJour(maintenant)));
      if (quand <= maintenant) { const d = new Date(quand); d.setDate(d.getDate() + 1); quand = d.getTime(); }
      jours.set(quand, [...(jours.get(quand) ?? []), c.s]);
    }
    for (const [quand, ss] of [...jours.entries()].sort((a, b) => a[0] - b[0]).slice(0, 30)) {
      const noms = ss.map((s) => SOURATES[s - 1].nom);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: ss.length > 1 ? `${ss.length} sourates à réviser` : `À réviser : ${noms[0]}`,
          body: ss.length > 1 ? `${noms.slice(0, 3).join(', ')}${ss.length > 3 ? '…' : ''} : récite-les par cœur avant de les oublier.`
            : 'C’est le bon moment pour la réciter par cœur, avant qu’elle ne s’efface.',
          data: { revision: true, s: ss[0] },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(quand) },
      });
    }
  } catch (e) { console.warn('[salam] rappels', e); }
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

// ouvrir une sourate à réviser (notification, liste) : le lecteur passe en mode par cœur
let parCoeurDemande = false;
let surParCoeur: (() => void) | null = null;
/** l'écran de lecture s'y abonne : la demande arrive aussi quand la sourate est déjà celle affichée */
export const ecouterParCoeur = (f: (() => void) | null) => { surParCoeur = f; };
export const ouvrirRevision = (s: number, choisir: (n: number) => void) => { parCoeurDemande = true; choisir(s); surParCoeur?.(); };
export const prendreParCoeur = () => { const x = parCoeurDemande; parCoeurDemande = false; return x; };
