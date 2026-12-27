// « Aider Salam » : des volontaires lisent des passages pour améliorer le modèle. Tout reste sur le téléphone
// (Documents/aider/<code>/ et aider.json) jusqu'à ce que la personne envoie elle-même son fichier. Pas de nom : un code.
// Le .zip se lit sur le Mac avec pipelines/aider.py.
import Constants from 'expo-constants';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';
import { EcrireZip, MORCEAU, type Poignee } from './archive.ts';
import { neuf, partager, rangerPartage } from './sauvegarde';
import { ecrireJSON, lireJSON } from './stockage';
import { ecrireWav } from './wav';
import { passageWarsh } from '../donnees/warsh';
import { controler, type Defaut, type Etape, type NiveauPersonne } from '../donnees/aider';

/** à augmenter si le texte de l'accord change : chaque fichier dit quel texte la personne a accepté */
export const VERSION_ACCORD = 1;
export interface Profil { voix: 'homme' | 'femme' | 'enfant'; langue: 'arabe' | 'francais' | 'autre'; niveau: NiveauPersonne; riwaya: 'hafs' | 'warsh' }
export interface Accords { mesurer: true; entrainer: boolean; distribuer: boolean; expres: boolean; mineur: boolean; date: string; version: number }
export interface Prise { duree: number; crete: number; defaut: Defaut; coupe: boolean; quand: string }
export interface Personne { code: string; profil: Profil; accords: Accords; prises: Record<string, Prise>; passees: string[]; partage?: string }
interface Etat { courante: string | null; personnes: Record<string, Personne> }

let etat: Etat = lireJSON<Etat>('aider.json') ?? { courante: null, personnes: {} };
const abonnes = new Set<() => void>();
const changer = (e: Etat) => { etat = e; ecrireJSON('aider.json', etat); abonnes.forEach((f) => f()); };
export const useAider = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => etat);

const dossier = (code: string) => { const d = new Directory(Paths.document, 'aider', code); if (!d.exists) d.create({ intermediates: true }); return d; };
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // sans I, L, O, 0, 1 : le code se recopie à la main sur la feuille d'accord
const nouveauCode = (): string => {
  const c = Array.from({ length: 6 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join('');
  return etat.personnes[c] ? nouveauCode() : c;
};

/** versets de l'étape dans la numérotation de la lecture choisie (les étapes sont notées en Hafs) */
export const refDe = (e: Etape, riwaya: 'hafs' | 'warsh') => (riwaya === 'warsh' ? passageWarsh(e.s, e.de, e.a) : { de: e.de, a: e.a });
export const uriPrise = (code: string, id: string) => new File(dossier(code), `${id}.wav`).uri;

export function commencer(profil: Profil, accords: Pick<Accords, 'entrainer' | 'distribuer' | 'expres' | 'mineur'>) {
  const code = nouveauCode();
  const p: Personne = { code, profil, accords: { ...accords, mesurer: true, date: new Date().toISOString(), version: VERSION_ACCORD }, prises: {}, passees: [] };
  changer({ courante: code, personnes: { ...etat.personnes, [code]: p } });
}
export const choisirPersonne = (code: string | null) => changer({ ...etat, courante: code });
const modifier = (code: string, f: (p: Personne) => Personne) => {
  const p = etat.personnes[code];
  if (p) changer({ ...etat, personnes: { ...etat.personnes, [code]: f(p) } });
};

/** écrite à côté d'abord : l'ancienne prise ne part que si la nouvelle est entière sur le téléphone */
export function garderPrise(code: string, e: Etape, x: Float32Array, coupe: boolean) {
  const d = dossier(code);
  ecrireWav(x, `${e.id}.nouveau.wav`, 16000, d);
  const f = new File(d, `${e.id}.wav`);
  if (f.exists) f.delete();
  new File(d, `${e.id}.nouveau.wav`).rename(`${e.id}.wav`);
  const c = controler(x);
  modifier(code, (p) => ({
    ...p, passees: p.passees.filter((i) => i !== e.id), partage: undefined,
    prises: { ...p.prises, [e.id]: { duree: Math.round(c.duree * 100) / 100, crete: Math.round(c.crete * 1000) / 1000, defaut: c.defaut, coupe, quand: new Date().toISOString() } },
  }));
}
export function oublierPrise(code: string, id: string) {
  try { const f = new File(dossier(code), `${id}.wav`); if (f.exists) f.delete(); } catch { /* déjà parti */ }
  modifier(code, (p) => { const prises = { ...p.prises }; delete prises[id]; return { ...p, prises, partage: undefined }; });
}
export const passer = (code: string, id: string) => modifier(code, (p) => ({ ...p, passees: [...p.passees.filter((i) => i !== id), id] }));
export const reprendrePassees = (code: string) => modifier(code, (p) => ({ ...p, passees: [] }));

export function effacerPersonne(code: string) {
  try { const d = new Directory(Paths.document, 'aider', code); if (d.exists) d.delete(); } catch { /* déjà parti */ }
  const personnes = { ...etat.personnes }; delete personnes[code];
  changer({ courante: etat.courante === code ? null : etat.courante, personnes });
}

const pause = () => new Promise<void>((ok) => setTimeout(ok, 0));
/** un .zip avec aide.json et les sons, donné à la feuille de partage ; avancement : de 0 à 1 */
export async function envoyer(p: Personne, liste: Etape[], avancement: (x: number) => void) {
  const d = dossier(p.code);
  const faites = liste.map((e) => ({ e, f: new File(d, `${e.id}.wav`) })).filter(({ e, f }) => p.prises[e.id] && f.exists);
  if (!faites.length) throw new Error('Il n’y a encore rien à envoyer.');
  const total = faites.reduce((a, x) => a + (x.f.size ?? 0), 0);
  if (total * 1.05 > Paths.availableDiskSpace) throw new Error(`Il faut ${Math.ceil(total / 1e6)} Mo libres sur le téléphone pour préparer le fichier.`);
  const fiche = {
    app: 'salam-aide', version: 1, code: p.code, profil: p.profil, accords: p.accords, exporte: new Date().toISOString(),
    appareil: { os: Platform.OS, version: String(Platform.Version), modele: Platform.OS === 'android' ? Platform.constants.Model : undefined, app: Constants.expoConfig?.version },
    prises: faites.map(({ e }) => ({
      id: e.id, son: `sons/${e.id}.wav`, sourate: e.s, ...refDe(e, p.profil.riwaya),
      consigne: e.consigne ? { mot: e.consigne.mot, type: e.consigne.type, attendu: e.consigne.attendu, entendu: e.consigne.entendu } : null,
      ...p.prises[e.id],
    })),
  };
  const f = neuf(`salam-aide-${p.code}.zip`);
  let parti = false;
  try {
    const sortie = f.open(FileMode.ReadWrite);
    try {
      const z = new EcrireZip(sortie as Poignee), json = new TextEncoder().encode(JSON.stringify(fiche, null, 1));
      let donne = false, fait = 0;
      await z.ajouter('aide.json', json.length, () => { if (donne) return new Uint8Array(0); donne = true; return json; });
      for (const { e, f: son } of faites) {
        const h = son.open(FileMode.ReadOnly);
        try { await z.ajouter(`sons/${e.id}.wav`, son.size ?? 0, () => { const b = h.readBytesSync(MORCEAU); fait += b.length; return b; }, pause); } finally { h.close(); }
        avancement(fait / total);
      }
      z.finir();
    } finally { sortie.close(); }
    await partager(f, 'application/zip', 'public.zip-archive', 'Aider Salam');
    parti = true;
    modifier(p.code, (x) => ({ ...x, partage: new Date().toISOString() }));
  } finally { rangerPartage(f, parti); }
}
