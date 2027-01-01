import { router } from 'expo-router';

/** ferme l'écran ouvert. Ouvert par un lien ou par le widget, il peut être seul dans la pile : on revient alors au lecteur. */
export const fermerEcran = () => { if (router.canGoBack()) router.back(); else router.replace('/'); };
/** depuis un menu ou une feuille : revenir au texte, quel que soit le nombre d'écrans ouverts */
export const revenirAuTexte = () => { if (router.canDismiss()) router.dismissAll(); else fermerEcran(); };

/** l'écran de lecture est-il là, même sous un menu ? (compté par l'écran lui-même) */
export const lecture = { ouverte: 0 };
/** un lien ou une notification arrive pendant que l'app est ouverte : fermer les menus, sans empiler un second écran de lecture (le verset
 *  demandé s'ouvrait dans l'un, on regardait l'autre) */
export const montrerTexte = () => { if (router.canDismiss()) router.dismissAll(); if (!lecture.ouverte) router.replace('/'); };
