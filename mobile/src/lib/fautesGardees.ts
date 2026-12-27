// Les fautes restent d'un lancement à l'autre : une fiche par lecture (Hafs, Warsh), rangée par sourate.
// L'audio de chaque souffle fautif est copié dans Documents/souffles pour pouvoir le réécouter plus tard.
import { ecrireJSON, lireJSON } from './stockage';
import { Directory, File, Paths } from 'expo-file-system';
import type { Faute } from './recitation';

type Fiche = Record<string, Record<number, Faute>>;
const cache: Record<string, Fiche> = {};
export const dossierSouffles = () => { const d = new Directory(Paths.document, 'souffles'); if (!d.exists) d.create(); return d; };

function lire(riwaya: string): Fiche {
  if (cache[riwaya]) return cache[riwaya];
  let f: Fiche = {};
  f = lireJSON<typeof f>(`fautes-${riwaya}.json`) ?? f;
  // l'adresse du dossier de l'app change à chaque installation : on ne garde que le nom du fichier audio
  const d = dossierSouffles();
  for (const s of Object.values(f)) for (const ft of Object.values(s)) ft.audio = new File(d, ft.audio.split('/').pop()!).uri;
  return (cache[riwaya] = f);
}

export function fautesDe(riwaya: string, sourate: number): Record<number, Faute> {
  return { ...(lire(riwaya)[sourate] ?? {}) };
}

export function garderFautes(riwaya: string, sourate: number, fautes: Record<number, Faute>) {
  const f = lire(riwaya);
  const avant = f[sourate] ?? {};
  if (Object.keys(fautes).length) f[sourate] = fautes; else delete f[sourate];
  ecrireJSON(`fautes-${riwaya}.json`, f);
  // un souffle dont plus aucune faute ne dépend : son audio peut partir
  const vivants = new Set<string>();
  for (const s of Object.values(f)) for (const ft of Object.values(s)) vivants.add(ft.audio.split('/').pop()!);
  for (const ft of Object.values(avant)) {
    const nom = ft.audio.split('/').pop()!;
    if (!vivants.has(nom)) try { const a = new File(dossierSouffles(), nom); if (a.exists) a.delete(); } catch { /* déjà parti */ }
  }
}

/** sourates qui ont encore des fautes, avec leur nombre */
export function souratesAReprendre(riwaya: string): { s: number; n: number }[] {
  return Object.entries(lire(riwaya)).map(([s, x]) => ({ s: +s, n: Object.keys(x).length })).filter((x) => x.n > 0);
}
