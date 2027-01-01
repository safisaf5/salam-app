// Activité en direct pendant une récitation : écran verrouillé et Dynamic Island des iPhone (iOS 17 et plus). Ailleurs, tout est
// sans effet. Le temps est compté par iOS ; le module natif n'envoie qu'une mise à jour toutes les 2 secondes, la dernière connue.
import natif, { type Maj } from '../../modules/salam-activite';
import type { Riwaya } from './preferences';

let total = 0;
const part = (verset: number) => (total > 0 ? Math.min(1, Math.max(0, verset / total)) : 0);
// l'un après l'autre : un arrêt demandé pendant l'ouverture laisserait sinon une activité sans personne pour la fermer
let file: Promise<unknown> = Promise.resolve();
const envoyer = (f: () => Promise<unknown>) => { file = file.then(f).catch((e) => console.warn('[salam] activité en direct', e)); };

/** au départ du micro, l'app étant à l'écran (iOS refuse de l'ouvrir en arrière-plan). total : versets de la sourate */
export function demarrerActivite(d: { sourate: number; nom: string; riwaya: Riwaya; verset: number; total: number }) {
  const n = natif; if (!n) return;
  total = d.total;
  const avancement = part(d.verset - 1);      // le verset de départ n'est pas encore récité
  envoyer(() => n.demarrer({ sourate: d.sourate, nom: d.nom, lecture: d.riwaya, verset: d.verset, avancement }));
}

/** à chaque souffle corrigé ; on peut l'appeler aussi souvent qu'on veut. avancement : 0 à 1, sinon déduit du verset.
 *  Si la récitation passe à une autre sourate, donner aussi sourate, nom et total */
export function majActivite(m: { verset?: number; justes?: number; reprendre?: number; avancement?: number; sourate?: number; nom?: string; total?: number }) {
  const n = natif; if (!n) return;
  const { total: t, ...reste } = m;
  if (t != null) total = t;
  const envoi: Maj = { ...reste };
  if (envoi.avancement == null && m.verset != null) envoi.avancement = part(m.verset);
  envoyer(() => n.maj(envoi));
}

/** à la fin de la séance, une fois les derniers souffles corrigés : le bilan reste cinq minutes sur l'écran verrouillé, ou
 *  disparaît tout de suite si l'app est à l'écran */
export function finirActivite(b: { justes?: number; reprendre?: number } = {}) {
  const n = natif; if (n) envoyer(() => n.finir(b.justes ?? null, b.reprendre ?? null));
}

/** le micro se ferme parce qu'on a quitté l'app pendant une prière : l'activité le dit ; au retour, elle reprend */
export const interrompreActivite = () => { const n = natif; if (n) envoyer(() => n.interrompre()); };
export const reprendreActivite = () => { const n = natif; if (n) envoyer(() => n.reprendre()); };

/** le bouton Arrêter de l'activité a été touché : arrêter le micro, puis finirActivite. Rend de quoi se désabonner */
export function surArret(f: () => void): () => void {
  const a = natif?.addListener('onArreter', f);
  return () => a?.remove();
}
