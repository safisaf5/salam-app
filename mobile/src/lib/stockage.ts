// Lecture et écriture des petits fichiers JSON de l'app (révisions, série, niveaux, fautes gardées, réglages).
// On écrit d'abord dans un fichier à côté, puis on le met à la place : une app tuée en pleine écriture laisse
// soit l'ancien fichier, soit le nouveau, jamais un fichier coupé. writeSync, et pas write : write rend la main avant
// d'avoir écrit (expo-file-system 58), et le renommage mettait alors un fichier vide à la place des données. Un fichier illisible est mis de côté, pas écrasé.
import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

export function lireJSON<T>(nom: string): T | undefined {
  for (const n of [nom, `${nom}.nouveau`]) {
    const f = new File(Paths.document, n);
    try {
      if (f.exists) return JSON.parse(f.textSync()) as T;
    } catch {
      try { f.rename(`${n}.illisible-${Date.now()}`); } catch { /* tant pis : il sera remplacé */ }
    }
  }
  return undefined;
}

// Après la reprise d'une sauvegarde, l'app garde encore les anciennes données en mémoire : plus rien ne s'écrit jusqu'à
// ce qu'elle soit fermée et rouverte. (La relancer toute seule la fait planter : onnxruntime ne supporte pas
// reloadAppAsync.)
let gele = false;
const abonnes = new Set<() => void>();
export const geler = () => { gele = true; abonnes.forEach((f) => f()); };
export const useGele = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => gele);

export function ecrireJSON(nom: string, valeur: unknown) {
  if (gele) return;
  try {
    const neuf = new File(Paths.document, `${nom}.nouveau`);
    if (neuf.exists) neuf.delete();
    neuf.create();
    neuf.writeSync(JSON.stringify(valeur));
    const f = new File(Paths.document, nom);
    if (f.exists) f.delete();
    neuf.rename(nom);
  } catch { /* reste en mémoire */ }
}
