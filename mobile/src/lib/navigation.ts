import { router } from 'expo-router';

/** ferme l'écran ouvert. Ouvert par un lien ou par le widget, il peut être seul dans la pile : on revient alors au lecteur. */
export const fermerEcran = () => { if (router.canGoBack()) router.back(); else router.replace('/'); };
