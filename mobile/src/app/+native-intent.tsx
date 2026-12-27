// Liens du widget iPhone : salam://revision/<sourate> ouvre la sourate en mode par cœur,
// salam://verset/<sourate>/<verset> ouvre le verset du jour. Les deux mènent à l'écran de lecture. Le widget compte les versets
// comme Hafs. Un numéro qui n'existe pas n'est pas suivi : gardée dans les réglages, une sourate 999 empêchait l'app de se rouvrir.
import { versetWarsh } from '../donnees/warsh';
import { allerA, choisirSourate, riwayaChoisie } from '../lib/preferences';
import { ouvrirRevision } from '../lib/revisions';

const SOURATES: { versets: number }[] = require('../donnees/sourates.json');

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const r = /revision\/(\d+)/.exec(path);
    if (r) { if (SOURATES[Number(r[1]) - 1]) ouvrirRevision(Number(r[1]), choisirSourate); return '/'; }
    const v = /verset\/(\d+)\/(\d+)/.exec(path);
    if (v) {
      const s = Number(v[1]), h = Number(v[2]);
      if (h >= 1 && h <= (SOURATES[s - 1]?.versets ?? 0)) allerA(s, riwayaChoisie() === 'warsh' ? versetWarsh(s, h) : h);
      return '/';
    }
  } catch (e) { console.warn('[salam] lien', e); }
  return path;
}
