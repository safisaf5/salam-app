// le peu de React, de React Native et d'Expo dont ces fichiers ont besoin
export const useSyncExternalStore = (_, lire) => lire();
export const Platform = { OS: 'ios' };
const ecoutes = new Set();
export const AppState = { addEventListener: (_, f) => { ecoutes.add(f); return { remove: () => ecoutes.delete(f) }; }, passer: (etat) => ecoutes.forEach((f) => f(etat)) };
export const sortis = new Set();
export const requireOptionalNativeModule = () => ({ horsSauvegarde: (uri) => { sortis.add(uri); } });
