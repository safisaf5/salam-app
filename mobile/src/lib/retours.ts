// Les avis des récitants sur les corrections : « oui, c'était une faute » ou « non, je l'ai bien dit ».
// Chaque avis est gardé sur le téléphone avec le son du souffle, pour mesurer les fausses alertes et réentraîner
// le modèle. Rien ne part tout seul : l'export passe par la feuille de partage d'iOS.
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import type { Faute } from './recitation';
import { zipper } from './zip';
import { compacterAvis, sonsOrphelins } from './entretien.ts';

export type Verdict = 'faute' | 'pas_faute';
export interface Avis {
  id: string; date: string; verdict: Verdict; modele: string; niveau: string;
  riwaya?: string;          // absent : avis d'avant le 22.12.2026, lecture inconnue
  sourate: number; verset: number; mot: number; place: number; texte: string; grave: boolean;
  remarques: string[]; conseils: string[]; regles: string[];
  debut: number | null; fin: number | null; zones: ({ debut: number; fin: number } | null)[];
  audio: string;            // nom du WAV dans le dossier des retours
}

const MODELES: Record<string, string> = { hafs: 'salam-hafs-v14-int8', warsh: 'salam-warsh-v14-int8' };
const dossier = () => { const d = new Directory(Paths.document, 'retours'); if (!d.exists) d.create(); return d; };
const journal = () => new File(dossier(), 'avis.jsonl');

let cache: Avis[] | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

export function tousLesAvis(): Avis[] {
  if (cache) return cache;
  const j = journal();
  const { avis, reecrire } = compacterAvis<Avis>(j.exists ? j.textSync() : '');
  cache = avis;
  // au premier chargement : le journal ne garde qu'une ligne par avis, et les sons qui ne servent plus partent
  if (reecrire) {
    try {
      const neuf = new File(dossier(), 'avis.jsonl.nouveau');
      if (neuf.exists) neuf.delete();
      neuf.create();
      neuf.writeSync(avis.map((x) => JSON.stringify(x) + '\n').join(''));
      j.delete(); neuf.rename('avis.jsonl');
    } catch { /* on réessaiera au prochain lancement */ }
  }
  try {
    const noms = dossier().list().filter((f): f is File => f instanceof File).map((f) => f.name);
    for (const n of sonsOrphelins(noms, avis)) try { new File(dossier(), n).delete(); } catch { /* tant pis */ }
  } catch { /* rien */ }
  return cache;
}

function ajouterLigne(o: object) {
  const j = journal();
  const avant = j.exists ? j.textSync() : '';
  j.writeSync(avant + JSON.stringify(o) + '\n');
}

/** même faute (même mot, même souffle) → même identifiant : un nouvel avis remplace l'ancien */
export const idFaute = (f: Faute) => `${f.souffle}#${f.place}`;

export function donnerAvis(f: Faute, verdict: Verdict, contexte: { sourate: number; niveau: string; riwaya: string }) {
  const id = idFaute(f);
  const nomAudio = `${f.souffle}.wav`;
  const wav = new File(dossier(), nomAudio);
  if (!wav.exists) { try { new File(f.audio).copySync(wav); } catch { /* le son du cache a disparu : on garde l'avis */ } }
  const a: Avis = {
    id, date: new Date().toISOString(), verdict, modele: MODELES[contexte.riwaya] ?? contexte.riwaya, riwaya: contexte.riwaya, niveau: contexte.niveau,
    sourate: contexte.sourate, verset: f.verset, mot: f.mot, place: f.place, texte: f.texte, grave: !f.ok,
    remarques: f.remarques, conseils: f.conseils, regles: f.regles,
    debut: f.debut, fin: f.fin, zones: f.zones.map((z) => (z ? { debut: z.debut, fin: z.fin } : null)), audio: nomAudio,
  };
  ajouterLigne(a);
  cache = [...tousLesAvis().filter((x) => x.id !== id), a];
  prevenir();
}

export function retirerAvis(id: string) {
  ajouterLigne({ id, annule: true, date: new Date().toISOString() });
  cache = tousLesAvis().filter((x) => x.id !== id);
  prevenir();
}

export function useAvis(): Avis[] {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f); }, tousLesAvis);
}

/** un .zip (sans compression) avec avis.json et les sons, prêt pour la feuille de partage */
export function exporterAvis(): string {
  const avis = tousLesAvis();
  const fichiers: { nom: string; data: Uint8Array }[] = [
    { nom: 'avis.json', data: new TextEncoder().encode(JSON.stringify({ app: 'salam', exporte: new Date().toISOString(), avis }, null, 1)) },
  ];
  for (const nom of new Set(avis.map((a) => a.audio))) {
    const f = new File(dossier(), nom);
    if (f.exists) fichiers.push({ nom: `sons/${nom}`, data: f.bytesSync() });
  }
  const zip = new File(Paths.cache, `salam-retours-${new Date().toISOString().slice(0, 10)}.zip`);
  if (zip.exists) zip.delete();
  zip.create();
  zip.writeSync(zipper(fichiers));
  return zip.uri;
}
