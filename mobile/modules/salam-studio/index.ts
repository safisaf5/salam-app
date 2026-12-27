// Traitement « studio » d'un verset gardé, sur le téléphone (module natif iOS, voir ios/Traitement.swift).
import { requireOptionalNativeModule } from 'expo';

export type Prereglage = 'naturel' | 'mosquee' | 'studio' | 'clair';
export interface Bilan { duree: number; lufs: number; crete: number; lufsAvant: number; neuronal: boolean; uri: string }
export interface OptionsVideo { texte: string; titre: string; sousTitre: string; police?: string; fond?: string; encre?: string; accent?: string }

interface Natif {
  traiter(entree: string, sortie: string, prereglage: Prereglage, modele: string | null): Promise<Bilan>;
  video(audio: string, sortie: string, options: OptionsVideo): Promise<string>;
  woffEnTtf?(entree: string, sortie: string): Promise<void>;     // Android seulement
}

const natif = requireOptionalNativeModule<Natif>('SalamStudio');

/** Android ne lit pas les polices .woff : on les remet en .ttf */
export const woffEnTtf = (entree: string, sortie: string): Promise<void> =>
  natif?.woffEnTtf?.(entree, sortie) ?? Promise.reject(new Error('module SalamStudio absent : recompiler l’app'));

/** false dans une version de l'app compilée avant le module */
export const studioDisponible = natif != null;

/** modele : chemin de DeepFilterNet 3 s'il est téléchargé ; sinon débruitage par soustraction spectrale */
export function traiter(entree: string, sortie: string, prereglage: Prereglage, modele: string | null = null): Promise<Bilan> {
  if (!natif) return Promise.reject(new Error('module SalamStudio absent : recompiler l’app'));
  return natif.traiter(entree, sortie, prereglage, modele);
}

export function video(audio: string, sortie: string, options: OptionsVideo): Promise<string> {
  if (!natif) return Promise.reject(new Error('module SalamStudio absent : recompiler l’app'));
  return natif.video(audio, sortie, options);
}
