// Ouvrir un exercice de l'écran de lecture depuis un autre écran (les astuces de mémorisation). Même principe que la révision
// ouverte par un rappel (lib/revisions.ts) : la demande attend que l'écran de lecture la prenne.
export type Exercice = 'menu' | 'premiers';
let demande: Exercice | null = null;
let surDemande: ((s: number) => void) | null = null;
/** f reçoit la sourate demandée : si elle n'est pas encore ouverte, c'est son ouverture qui lancera l'exercice */
export const ecouterExercice = (f: ((s: number) => void) | null) => { surDemande = f; };
export const ouvrirExercice = (e: Exercice, s: number, choisir: (n: number) => void) => { demande = e; choisir(s); surDemande?.(s); };
export const prendreExercice = () => { const x = demande; demande = null; return x; };
