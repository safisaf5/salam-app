// Assiduité : pour chaque jour, le temps passé à réciter et le nombre de mots. Gardé à part de l'historique (qu'on
// peut effacer pour faire de la place) ; rien ne part du téléphone.
import { ecrireJSON, lireJSON } from './stockage';
import { useSyncExternalStore } from 'react';

export interface Jour { secondes: number; mots: number; seances: number }
type Journal = Record<string, Jour>;          // « 2026-12-18 » → jour

let journal: Journal = {};
journal = lireJSON<Journal>('assiduite.json') ?? {};
let version = 0;
const abonnes = new Set<() => void>();

export const cleJour = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** fin d'une séance : on l'ajoute à son jour */
export function noterSeance(debut: number, secondes: number, mots: number) {
  if (secondes < 5 && mots === 0) return;
  const k = cleJour(debut), j = journal[k] ?? { secondes: 0, mots: 0, seances: 0 };
  journal = { ...journal, [k]: { secondes: j.secondes + secondes, mots: j.mots + mots, seances: j.seances + 1 } };
  ecrireJSON('assiduite.json', journal);
  version++; abonnes.forEach((f) => f());
}

export const jours = () => journal;
export const useAssiduite = () => {
  useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => version);
  return journal;
};

// ---------- série indulgente (docs/memorization-research.md) ----------
// Une habitude se forme même avec des jours manqués (Lally et al. 2010), et une série qui casse fait souvent
// abandonner (Silverman et Barasch 2023). Donc : un objectif de 5 jours sur 7 dans la semaine plutôt que chaque jour,
// des jours de gel gagnés par la régularité (1 pour 7 jours pratiqués, 2 au plus) qui couvrent un jour manqué, et un
// jour manqué sans gel se rattrape le lendemain par deux séances. Jamais de punition affichée.
export const OBJECTIF_SEMAINE = 5;
const GELS_MAX = 2;
const JOUR = 86400000;
/** un jour compte s'il y a eu une vraie récitation : une minute, ou une dizaine de mots */
export const jourActif = (j?: Jour) => !!j && (j.secondes >= 60 || j.mots >= 10);
const repare = (j?: Jour) => !!j && j.seances >= 2 && jourActif(j);
const midi = (t: number) => { const d = new Date(t); d.setHours(12, 0, 0, 0); return d.getTime(); };

export interface Serie {
  jours: number;            // jours d'affilée (gels et rattrapages compris)
  gels: number;             // jours de gel en réserve
  aRattraper: boolean;      // hier manqué, sans gel : deux séances aujourd'hui gardent la série
  semaine: { cle: string; actif: boolean; gel: boolean; futur: boolean }[];   // lundi → dimanche
  faitsSemaine: number;
}

/** où en est la semaine, en une phrase. On ne demande jamais plus de jours qu'il n'en reste */
export function phraseSemaine(s: Serie): string {
  if (s.aRattraper) return 'Hier est passé sans récitation : deux séances aujourd’hui et ta série continue.';
  const reste = OBJECTIF_SEMAINE - s.faitsSemaine, jours = (n: number) => `${n} jour${n > 1 ? 's' : ''}`;
  if (reste <= 0) return `Objectif atteint : ${s.faitsSemaine} jours sur 7.`;
  const passes = s.semaine.filter((j) => !j.futur), possibles = s.semaine.length - passes.length + (passes.length && !passes[passes.length - 1].actif ? 1 : 0);
  if (reste <= possibles) return `Encore ${jours(reste)} pour l’objectif de ${OBJECTIF_SEMAINE}.`;
  return possibles ? `Il reste ${jours(possibles)} cette semaine. L’objectif de ${OBJECTIF_SEMAINE} repart lundi.` : `L’objectif de ${OBJECTIF_SEMAINE} jours repart demain.`;
}

export function serie(j: Journal = journal, maintenant = Date.now()): Serie {
  const aujourdhui = cleJour(maintenant);
  const cles = Object.keys(j).filter((k) => jourActif(j[k])).sort();
  const couverts = new Set<string>();
  let jours = 0, gels = 0, depuisGel = 0, aRattraper = false;
  if (cles.length) {
    for (let t = midi(new Date(cles[0] + 'T12:00:00').getTime()); cleJour(t) <= aujourdhui; t += JOUR) {
      const k = cleJour(t), demain = j[cleJour(t + JOUR)];
      if (jourActif(j[k])) {
        jours++; depuisGel++;
        if (depuisGel >= 7) { gels = Math.min(GELS_MAX, gels + 1); depuisGel = 0; }
      } else if (k === aujourdhui) {
        // la journée n'est pas finie : rien ne se perd encore
      } else if (repare(demain)) {      // rattrapé le lendemain : le gel reste en réserve
        couverts.add(k);
      } else if (gels > 0) {
        gels--; couverts.add(k);
      } else if (cleJour(t + JOUR) === aujourdhui) {
        aRattraper = jours > 0;      // hier manqué : on peut encore rattraper aujourd'hui
      } else {
        jours = 0; depuisGel = 0;
      }
    }
  }
  const d = new Date(maintenant), lundi = midi(maintenant) - ((d.getDay() + 6) % 7) * JOUR;
  const semaine = Array.from({ length: 7 }, (_, i) => {
    const cle = cleJour(lundi + i * JOUR);
    return { cle, actif: jourActif(j[cle]), gel: couverts.has(cle), futur: cle > aujourdhui };
  });
  return { jours, gels, aRattraper, semaine, faitsSemaine: semaine.filter((x) => x.actif).length };
}
