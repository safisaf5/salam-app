// Tafsir d'Ibn Kathir en français : une traduction nouvelle, faite depuis l'arabe, livrée avec l'app (assets/tafsir).
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import * as Livre from '../donnees/tafsirLocal';
import { versetsHafsDe } from '../donnees/warsh';
import { SERVEUR_ESSAI } from './essai';
import { PUBLIQUE } from './version';

// d'autres versions du texte peuvent être ajoutées en local (metro.config.js) ; ici, aucune
type Local = { moderne: number; mot_a_mot: number };
const local: Local | null = 'default' in Livre ? Livre.default : (Livre as unknown as Local);
export const TAFSIR_LIVRE = local != null;
const NEUF: number = require('../../assets/tafsir/ibn-kathir.tafsir');

/** neuf : la traduction livrée avec l'app ; les deux autres : versions ajoutées en local */
export type VersionTafsir = 'neuf' | 'mot_a_mot' | 'moderne';
export const VERSIONS_TAFSIR: { id: VersionTafsir; nom: string }[] = [
  { id: 'neuf', nom: 'Nouvelle' },
  ...(PUBLIQUE ? [] : [{ id: 'moderne' as const, nom: 'Modernisé' }, { id: 'mot_a_mot' as const, nom: 'Texte du livre' }]),
];
/** versets : la traduction de chaque verset du passage (version neuve) ; dans le commentaire, « # » ouvre un intertitre et *…* est en italique */
export interface Groupe { debut: number; fin: number; traduction?: string; versets?: string[]; commentaire: string[] }
interface SourateTafsir { titre: string; intro?: string[]; groupes: Groupe[] }
/** n : 2 depuis que la traduction nouvelle est dans l'app ; un réglage d'avant passe à elle une fois */
interface Reglage { actif: boolean; version: VersionTafsir; serveur: string; n?: number }

const fichier = () => new File(Paths.document, 'tafsir.json');
let reglage: Reglage = { actif: true, version: 'neuf', serveur: __DEV__ ? `${SERVEUR_ESSAI}/tafsir` : '', n: 2 };
try {
  const f = fichier(), lu: Partial<Reglage> = f.exists ? JSON.parse(f.textSync()) : {};
  reglage = { ...reglage, ...lu, ...(lu.n !== 2 && { actif: true, version: 'neuf' as const, n: 2 }) };
} catch { /* premier lancement */ }
if (!VERSIONS_TAFSIR.some((x) => x.id === reglage.version)) reglage.version = 'neuf';

const abonnes = new Set<() => void>();
function changer(p: Partial<Reglage>) {
  reglage = { ...reglage, ...p };
  try { const f = fichier(); if (!f.exists) f.create(); f.writeSync(JSON.stringify(reglage)); } catch { /* reste en mémoire */ }
  abonnes.forEach((f) => f());
}
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
export const useReglageTafsir = () => useSyncExternalStore(abonner, () => reglage);
export const activerTafsir = (actif: boolean) => changer({ actif });
export const choisirVersionTafsir = (version: VersionTafsir) => changer({ version });
export const choisirServeurTafsir = (serveur: string) => changer({ serveur: serveur.trim().replace(/\/+$/, '') });

const memoire = new Map<string, Promise<SourateTafsir>>();
const dossier = (version: VersionTafsir) => new Directory(Paths.cache, 'tafsir', version);

/** une ligne par sourate : on ne déplie que celle qu'on lit (9,5 Mo en tout) */
async function duFichier(s: number): Promise<SourateTafsir> {
  const a = Asset.fromModule(NEUF);
  await a.downloadAsync();
  return JSON.parse((await new File(a.localUri!).text()).split('\n')[s - 1]);
}

const entiers = new Map<VersionTafsir, Promise<Record<string, SourateTafsir>>>();
async function duLivre(version: 'moderne' | 'mot_a_mot', s: number): Promise<SourateTafsir> {
  if (!entiers.has(version)) {
    const p = (async () => {
      const a = Asset.fromModule(local![version]);
      await a.downloadAsync();
      return JSON.parse(await new File(a.localUri!).text()) as Record<string, SourateTafsir>;
    })();
    entiers.set(version, p);
    p.catch(() => entiers.delete(version));
  }
  const x = (await entiers.get(version)!)[s];
  if (!x) throw new Error('absent');
  return x;
}

async function telecharger(version: VersionTafsir, s: number): Promise<SourateTafsir> {
  if (version === 'neuf') return duFichier(s);
  if (local) return duLivre(version, s);
  const d = dossier(version);
  const f = new File(d, `${s}.json`);
  if (f.exists) return JSON.parse(f.textSync());
  if (!reglage.serveur) throw new Error('Aucun serveur de tafsir réglé.');
  const r = await fetch(`${reglage.serveur}/${version}/${s}.json`);
  if (!r.ok) throw new Error(r.status === 404 ? 'absent' : `Le serveur répond ${r.status}.`);
  const texte = await r.text();
  const x: SourateTafsir = JSON.parse(texte);
  try { if (!d.exists) d.create({ intermediates: true }); if (!f.exists) f.create(); f.writeSync(texte); } catch { /* on l'a au moins en mémoire */ }
  return x;
}

function sourate(version: VersionTafsir, s: number) {
  const cle = `${version}/${s}`;
  let p = memoire.get(cle);
  if (!p) { p = telecharger(version, s); memoire.set(cle, p); p.catch(() => memoire.delete(cle)); }
  return p;
}

export interface Passage { version: VersionTafsir; titre: string; intro: string[]; hafs: number[]; groupes: Groupe[] }

/** Commentaire du verset s:v. Le livre suit la numérotation Hafs : en Warsh, on prend les versets Hafs que couvre
 *  le verset Warsh (un ou deux). Si la version demandée n'existe pas encore (réécriture en cours), on se rabat sur
 *  le texte du livre et `version` le dit. */
export async function passage(s: number, v: number, riwaya: 'hafs' | 'warsh', version: VersionTafsir): Promise<Passage> {
  const hafs = riwaya === 'warsh' ? [...new Set(versetsHafsDe(s, v))] : [v];
  let x: SourateTafsir;
  try { x = await sourate(version, s); }
  catch (e) {
    if (version !== 'moderne' || (e as Error).message !== 'absent') throw e;
    version = 'mot_a_mot'; x = await sourate(version, s);
  }
  const groupes: Groupe[] = [];
  for (const h of hafs) {
    // le groupe qui contient le verset, sinon le dernier qui commence avant (versets sans commentaire propre)
    const g = x.groupes.find((g) => g.debut <= h && h <= g.fin) ?? [...x.groupes].reverse().find((g) => g.debut <= h);
    if (g && !groupes.includes(g)) groupes.push(g);
  }
  // l'introduction de la sourate ne s'ouvre qu'avec son premier verset : ailleurs, elle passerait devant le verset demandé
  return { version, titre: x.titre, intro: v === 1 ? x.intro ?? [] : [], hafs, groupes };
}

/** vide le cache (après une nouvelle version des fichiers sur le serveur) */
export function oublierTafsir() {
  memoire.clear();
  try { const d = new Directory(Paths.cache, 'tafsir'); if (d.exists) d.delete(); } catch { /* rien à effacer */ }
}
