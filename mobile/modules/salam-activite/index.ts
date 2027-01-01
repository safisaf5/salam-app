// Activité en direct d'iOS (écran verrouillé, Dynamic Island) : module natif ios/, appelé par src/lib/activite.ts.
import { requireOptionalNativeModule } from 'expo';

export interface Depart { sourate: number; nom: string; lecture: string; verset: number; avancement: number }
export interface Maj { sourate?: number; nom?: string; verset?: number; justes?: number; reprendre?: number; avancement?: number }

interface Natif {
  demarrer(d: Depart): Promise<boolean>;
  maj(m: Maj): Promise<void>;
  interrompre(): Promise<void>;
  reprendre(): Promise<void>;
  finir(justes: number | null, reprendre: number | null): Promise<void>;
  addListener(evenement: 'onArreter', f: () => void): { remove(): void };
}

/** null sur Android, et dans une version de l'app compilée avant le module */
export default requireOptionalNativeModule<Natif>('SalamActivite');
