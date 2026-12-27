// Les versets récités sans faute, mis de côté pour être réécoutés : rien ne s'ouvre pendant la récitation. On les écoute et on
// choisit dans « Mon Coran enregistré », onglet « À trier ». Ce qui n'est pas gardé s'efface tout seul au bout de 7 jours.
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { adopter, type Proposition } from './coranEnregistre';
import { aOublier, type EnAttente } from './entretien';
import { ecrireJSON, lireJSON } from './stockage';
import { ecrireWav } from './wav';

export type { EnAttente };
const SR = 16000, FICHE = 'a-trier.json';
const dossier = () => { const d = new Directory(Paths.document, 'a-trier'); if (!d.exists) d.create(); return d; };
let liste: EnAttente[] = lireJSON<EnAttente[]>(FICHE) ?? [];
const abonnes = new Set<() => void>();
const fichier = (id: string) => new File(dossier(), `${id}.wav`);
const effacer = (id: string) => { try { const f = fichier(id); if (f.exists) f.delete(); } catch { /* déjà parti */ } };
function changer(l: EnAttente[]) {
  liste = l; ecrireJSON(FICHE, liste); abonnes.forEach((f) => f());
}
/** efface ce qui a passé son temps, et les prises en trop */
export function oublierVieux(maintenant = Date.now()) {
  const ids = new Set(aOublier(liste, maintenant));
  if (!ids.size) return;
  ids.forEach(effacer); changer(liste.filter((x) => !ids.has(x.id)));
}
export function mettreDeCote(p: Proposition) {
  const quand = Date.now(), neufs: EnAttente[] = [];
  for (const { v, pcm } of p.versets) {
    const id = `${p.riwaya}-${p.s}-${v}-${quand}`;
    try { ecrireWav(pcm, `${id}.wav`, SR, dossier()); } catch (e) { console.warn('[salam] à trier', e); continue; }   // plus de place : la récitation continue
    neufs.push({ id, riwaya: p.riwaya, s: p.s, v, niveau: p.niveau, quand, duree: Math.round((pcm.length / SR) * 10) / 10 });
  }
  if (!neufs.length) return;
  changer([...liste, ...neufs]); oublierVieux(quand);
}
/** garde ces prises dans « Mon Coran enregistré » et efface toutes les autres de cette lecture */
export function trier(riwaya: string, garder: Set<string>) {
  for (const x of liste) if (x.riwaya === riwaya) {
    if (garder.has(x.id)) adopter(riwaya, x.s, x.v, fichier(x.id), { quand: x.quand, niveau: x.niveau, duree: x.duree });
    effacer(x.id);
  }
  changer(liste.filter((x) => x.riwaya !== riwaya));
}
export const uriATrier = (id: string) => fichier(id).uri;
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
export const useATrier = (): EnAttente[] => useSyncExternalStore(abonner, () => liste);
