// Widgets iPhone (targets/widget) : l'app écrit ses cartes de révision et les jours récités dans l'App Group, les widgets
// les lisent et calculent eux-mêmes ce qui est dû chaque jour et la semaine en cours. Sans le module natif (Android, ancien build), rien ne se passe.
// La police du texte coranique (Amiri Quran) n'est pas livrée : l'app la télécharge déjà, elle en dépose une copie
// dans l'App Group pour que le widget écrive les versets comme l'app (sinon police système).
import { Platform } from 'react-native';
import { ExtensionStorage } from '@bacons/apple-targets';
import { File, Paths } from 'expo-file-system';
import type { Carte } from './revisions';
import { publierWidgetAndroid } from './widgetAndroid';
import { chargerPolice, POLICES_TEXTE } from './polices';

const GROUPE = 'group.ch.safwan.salam';
const SOURATES: { nom: string }[] = require('../donnees/sourates.json');
const stockage = Platform.OS === 'ios' ? new ExtensionStorage(GROUPE) : null;

export function publierWidget(cartes: Carte[]) {
  publierWidgetAndroid({ cartes });
  if (!stockage) return;
  try {
    const resume = cartes.map((c) => ({ s: c.s, nom: SOURATES[c.s - 1].nom, prochaine: c.prochaine }));
    stockage.set('cartes', JSON.stringify(resume));
    ExtensionStorage.reloadWidget('SalamWidget');
  } catch (e) { console.warn('[salam] widget', e); }
}

/** jours récités, « 2027-01-01 » (cleJour de assiduite.ts) : tous ou seulement les derniers. Le widget « Ma semaine » en tire la
 *  semaine en cours ; il repart de lui-même à zéro le lundi. À appeler au lancement et après chaque séance */
export function publierSemaine(jours: string[]) {
  publierWidgetAndroid({ jours });
  if (!stockage) return;
  try {
    const derniers = JSON.stringify([...jours].sort().slice(-7));
    if (stockage.get('semaine') === derniers) return;      // iOS compte les rafraîchissements
    stockage.set('semaine', derniers);
    ExtensionStorage.reloadWidget('SalamSemaine');
  } catch (e) { console.warn('[salam] widget de la semaine', e); }
}

/** copie AmiriQuran.ttf (documents de l'app) dans le conteneur partagé, une fois */
async function partagerPolice() {
  try {
    await chargerPolice('AmiriQuran', POLICES_TEXTE.AmiriQuran);
    const groupe = Paths.appleSharedContainers?.[GROUPE];
    const source = new File(Paths.document, 'polices', 'AmiriQuran.ttf');
    if (!groupe || !source.exists) return;
    const cible = new File(groupe, 'AmiriQuran.ttf');
    if (cible.exists && cible.size === source.size) return;
    if (cible.exists) cible.delete();
    source.copySync(cible);
    ExtensionStorage.reloadWidget();      // tous : deux widgets montrent des versets
  } catch (e) { console.warn('[salam] police du widget', e); }
}
if (stockage) partagerPolice();
