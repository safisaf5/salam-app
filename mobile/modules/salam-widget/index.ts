// Widgets Android (android/src/main) : l'app leur donne ses données, ils se redessinent. Rien sur iPhone, qui a les siens.
import { requireOptionalNativeModule } from 'expo';

interface Natif {
  /** textes JSON ; null : cette partie n'a pas changé */
  publier(cartes: string | null, jours: string | null): Promise<void>;
  actualiser(): Promise<void>;
}

/** null sur iPhone, et dans une version de l'app compilée avant le module */
export const widgets = requireOptionalNativeModule<Natif>('SalamWidget');
