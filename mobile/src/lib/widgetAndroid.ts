// Widgets Android (modules/salam-widget) : « À réviser », « Verset du jour » et « Ma semaine ». L'app publie ses cartes de
// révision et ses jours récités ; les widgets calculent eux-mêmes ce qui est dû chaque jour. Sans effet sur iPhone.
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { widgets } from '../../modules/salam-widget';
import type { Carte } from './revisions';
import { chargerPolice, POLICES_TEXTE } from './polices';

const SOURATES: { nom: string; ar: string }[] = require('../donnees/sourates.json');
const natif = Platform.OS === 'android' ? widgets : null;

/** cartes : toutes les cartes de révision ; jours : clés « 2026-12-18 » des jours récités. Ce qui n'est pas donné ne change pas. */
export function publierWidgetAndroid({ cartes, jours }: { cartes?: Carte[]; jours?: string[] }) {
  if (!natif) return;
  const resume = cartes?.map((c) => ({ s: c.s, nom: SOURATES[c.s - 1].nom, ar: SOURATES[c.s - 1].ar, prochaine: c.prochaine }));
  // « Ma semaine » ne regarde que la semaine en cours : deux semaines suffisent
  const recents = jours && [...jours].sort().slice(-14);
  natif.publier(resume ? JSON.stringify(resume) : null, recents ? JSON.stringify(recents) : null)
    .catch((e) => console.warn('[salam] widgets', e));
}

/** au premier lancement la police arabe n'est pas encore là : les widgets se redessinent quand elle arrive */
async function attendrePolice() {
  try {
    if (new File(Paths.document, 'polices', 'AmiriQuran.ttf').exists) return;
    await chargerPolice('AmiriQuran', POLICES_TEXTE.AmiriQuran);
    await natif?.actualiser();
  } catch (e) { console.warn('[salam] police des widgets', e); }
}
if (natif) attendrePolice();
