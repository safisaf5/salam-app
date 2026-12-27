// Entretien du stockage, sans dépendance au téléphone (testable avec node) : quelles séances de l'historique effacer,
// quelles séances rattraper dans l'assiduité, comment resserrer le journal des avis.

const JOUR = 86400000;

/** séances à effacer : plus vieilles que `jours` (comptés depuis la reprise pour celles d'une sauvegarde), puis les plus anciennes tant que le tout dépasse `octets` */
export function seancesAPurger(seances: { id: string; debut: number; octets: number; repris?: number }[], maintenant: number,
  limites: { jours: number; octets: number } = { jours: 30, octets: 1e9 }): string[] {
  const out: string[] = [];
  const gardees = [...seances].sort((a, b) => a.debut - b.debut).filter((x) => {
    if (maintenant - Math.max(x.debut, x.repris ?? 0) > limites.jours * JOUR) { out.push(x.id); return false; }
    return true;
  });
  let total = gardees.reduce((a, x) => a + x.octets, 0);
  for (const x of gardees) {
    if (total <= limites.octets) break;
    out.push(x.id); total -= x.octets;
  }
  return out;
}

/** séances jamais notées dans l'assiduité (app tuée avant la fin) : notee vaut false ; les anciennes n'ont pas le champ */
export const aRattraper = <T extends { id: string; notee?: boolean }>(resumes: T[], courante: string | null): T[] =>
  resumes.filter((r) => r.notee === false && r.id !== courante);

/** le journal des avis (une ligne par avis ou annulation) ramené à un avis par identifiant, dans l'ordre ;
 *  reecrire : des lignes en trop (remplacées, annulées, abîmées) */
export function compacterAvis<A extends { id: string }>(texte: string): { avis: A[]; reecrire: boolean } {
  const parId = new Map<string, A>();
  let lignes = 0;
  for (const l of texte.split('\n')) {
    if (!l.trim()) continue;
    lignes++;
    try {
      const a = JSON.parse(l);
      parId.delete(a.id);                 // un avis redonné passe à la fin, comme dans le journal
      if (!a.annule) parId.set(a.id, a);
    } catch { /* ligne abîmée : elle part à la réécriture */ }
  }
  const avis = [...parId.values()];
  return { avis, reecrire: lignes > avis.length };
}

/** sons du dossier des retours qu'aucun avis ne cite plus */
export const sonsOrphelins = (fichiers: string[], avis: { audio: string }[]): string[] => {
  const cites = new Set(avis.map((a) => a.audio));
  return fichiers.filter((f) => f.endsWith('.wav') && !cites.has(f));
};

/** un verset récité sans faute, mis de côté en attendant qu'on le réécoute */
export interface EnAttente { id: string; riwaya: string; s: number; v: number; niveau: number; quand: number; duree: number }
export const JOURS_A_TRIER = 7;
/** prises à effacer : plus vieilles que 7 jours, au-delà de trois du même verset (les plus anciennes), puis les plus
 *  anciennes tant que le tout dépasse `minutes` de son (100 minutes : environ 190 Mo) */
export function aOublier(liste: EnAttente[], maintenant: number, limites = { jours: JOURS_A_TRIER, parVerset: 3, minutes: 100 }): string[] {
  const out: string[] = [], vus = new Map<string, number>();
  let total = 0;
  for (const x of [...liste].sort((a, b) => b.quand - a.quand)) {
    const k = `${x.riwaya}:${x.s}:${x.v}`, n = vus.get(k) ?? 0;
    if (maintenant - x.quand > limites.jours * JOUR || n >= limites.parVerset || total + x.duree > limites.minutes * 60) { out.push(x.id); continue; }
    vus.set(k, n + 1); total += x.duree;
  }
  return out;
}
