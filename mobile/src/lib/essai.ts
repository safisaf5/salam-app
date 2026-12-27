// Essais avec de vrais enregistrements à la place du micro : version de développement, ou version compilée exprès avec
// EXPO_PUBLIC_SALAM_ESSAI (scripts/livrer_public.sh simulateur, ou emulateur). Vide dans les fichiers publiés.
/** serveur du Mac où sont les clips (fatiha.wav, warsh-fatiha.wav, priere.wav) */
export const SERVEUR_ESSAI = process.env.EXPO_PUBLIC_SALAM_ESSAI || (__DEV__ ? 'http://localhost:8091' : '');
export const ESSAI = SERVEUR_ESSAI !== '';
export const lireClip = async (url: string): Promise<ArrayBuffer> => (await fetch(url)).arrayBuffer();
