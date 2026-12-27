// Sauvegarde de ce qui ne se retrouve pas. Deux tailles :
//   données : mémorisation, niveaux, fautes, notes, assiduité, réglages (un petit .json) ;
//   avec la voix : la même chose, plus « Mon Coran enregistré » et l'historique des séances avec leur son (un .zip).
// L'utilisateur range le fichier où il veut, et le rouvre sur un autre téléphone ou après une réinstallation.
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { EcrireZip, extraire, lireZip, MORCEAU, type Entree, type Poignee } from './archive.ts';
import { ecrireJSON, geler, lireJSON } from './stockage';

const FICHIERS = ['preferences.json', 'habitude.json', 'revisions.json', 'assiduite.json', 'livre.json',
  'progression-hafs.json', 'progression-warsh.json', 'fautes-hafs.json', 'fautes-warsh.json', 'notes.json'];
const FICHES_VOIX = ['coran-enregistre-hafs.json', 'coran-enregistre-warsh.json'];
export interface Donnees { app: 'salam'; version: 1; date: string; fichiers: Record<string, object> }
export interface Sauvegarde { donnees: Donnees; sons: Entree[]; archive: File | null }

const lireDonnees = (noms: string[]): Donnees => {
  const fichiers: Record<string, object> = {};
  for (const n of noms) { const x = lireJSON<object>(n); if (x) fichiers[n] = x; }
  return { app: 'salam', version: 1, date: new Date().toISOString(), fichiers };
};
export const neuf = (nom: string) => { const f = new File(Paths.cache, nom); if (f.exists) f.delete(); f.create(); return f; };
export const partager = (f: File, mimeType: string, UTI: string, dialogTitle = 'Sauvegarde Salam') => Sharing.shareAsync(f.uri, { mimeType, UTI, dialogTitle });
/** une archive partagée contient toute la voix : on ne la garde pas. Sur iOS, le partage est fini quand il rend la main.
 *  Sur Android, il la rend dès que l'app est choisie, avant qu'elle ait lu le fichier : on l'efface au lancement suivant */
export const rangerPartage = (f: File, parti: boolean) => { if (!parti || Platform.OS === 'ios') { try { if (f.exists) f.delete(); } catch { /* le cache d'iOS s'en chargera */ } } };
export function oublierPartages() {
  try {
    for (const f of new Directory(Paths.cache).list()) if (f instanceof File && /^salam-(aide|sauvegarde-voix)-.*\.zip$/.test(f.name)) f.delete();
  } catch { /* au prochain lancement */ }
}
const pause = () => new Promise<void>((ok) => setTimeout(ok, 0));

export async function sauvegarder() {
  const d = lireDonnees(FICHIERS), f = neuf(`salam-sauvegarde-${d.date.slice(0, 10)}.json`);
  f.writeSync(JSON.stringify(d));
  await partager(f, 'application/json', 'public.json');
}

// ce qu'une archive peut contenir : rien d'autre n'est écrit à la reprise
const SON = /^(coran-enregistre\/(hafs|warsh)\/\d{1,3}-\d{1,3}\.wav|historique\/h[a-z0-9]+\/(\d{4,}\.wav|(seance|resume)\.json))$/;
function sonsDuTelephone(): { nom: string; f: File }[] {
  const out: { nom: string; f: File }[] = [];
  const parcourir = (d: Directory, chemin: string) => {
    if (!d.exists) return;
    for (const x of d.list()) {
      if (x instanceof Directory) parcourir(x, `${chemin}/${x.name}`);
      else if (SON.test(`${chemin}/${x.name}`)) out.push({ nom: `${chemin}/${x.name}`, f: x });
    }
  };
  for (const r of ['coran-enregistre', 'historique']) parcourir(new Directory(Paths.document, r), r);
  return out;
}
/** poids des enregistrements, en octets */
export const tailleVoix = () => { try { return sonsDuTelephone().reduce((a, x) => a + (x.f.size ?? 0), 0); } catch { return 0; } };

/** données et enregistrements dans un .zip ; avancement : de 0 à 1 */
export async function sauvegarderVoix(avancement: (x: number) => void) {
  const d = lireDonnees([...FICHIERS, ...FICHES_VOIX]), sons = sonsDuTelephone();
  const total = Math.max(1, sons.reduce((a, x) => a + (x.f.size ?? 0), 0));
  if (total * 1.05 > Paths.availableDiskSpace) throw new Error(`Il faut ${Math.ceil(total / 1e6)} Mo libres sur le téléphone pour préparer l’archive.`);
  const f = neuf(`salam-sauvegarde-voix-${d.date.slice(0, 10)}.zip`);
  let parti = false;
  try {
    const sortie = f.open(FileMode.ReadWrite);
    try {
      const z = new EcrireZip(sortie as Poignee);
      const json = new TextEncoder().encode(JSON.stringify(d));
      let donne = false;
      await z.ajouter('donnees.json', json.length, () => { if (donne) return new Uint8Array(0); donne = true; return json; });
      let fait = 0;
      for (const { nom, f: son } of sons) {
        const e = son.open(FileMode.ReadOnly);
        try { await z.ajouter(nom, son.size ?? 0, () => { const b = e.readBytesSync(MORCEAU); fait += b.length; return b; }, pause); } finally { e.close(); }
        avancement(fait / total);
      }
      z.finir();
    } finally { sortie.close(); }
    await partager(f, 'application/zip', 'public.zip-archive');
    parti = true;
  } finally { rangerPartage(f, parti); }
}

const verifier = (d: Donnees) => {
  if (d?.app !== 'salam' || d.version !== 1 || !d.fichiers || typeof d.fichiers !== 'object') throw new Error('Ce fichier n’est pas une sauvegarde de Salam.');
  return d;
};
const COPIE = 'salam-reprise.tmp';
const oublierCopie = () => { try { const c = new File(Paths.cache, COPIE); if (c.exists) c.delete(); } catch { /* rien */ } };
/** Drive et d'autres donnent un flux où l'on ne peut pas se déplacer (taille 0) : on passe alors par une copie */
function lisible(f: File): File {
  oublierCopie();
  try { const h = f.open(FileMode.ReadOnly); try { if (h.size) { h.offset = 0; return f; } } finally { h.close(); } } catch { /* copie */ }
  const c = new File(Paths.cache, COPIE);
  f.copySync(c);
  return c;
}
function estZip(f: File) {
  const h = f.open(FileMode.ReadOnly);
  try { const b = h.readBytesSync(4); return b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4; } finally { h.close(); }
}
/** le fichier choisi, vérifié ; null si l'utilisateur a renoncé */
export async function choisirSauvegarde(): Promise<Sauvegarde | null> {
  const r = await File.pickFileAsync({ mimeTypes: ['application/json', 'application/zip'] });
  if (r.canceled) return null;
  const f = lisible(r.result);
  // au contenu, pas au nom : choisi dans « Récents » sur Android, un fichier arrive sans nom ni extension
  if (!estZip(f)) {
    let d: Donnees;
    try { d = JSON.parse(f.textSync()); } catch { throw new Error('Ce fichier n’est pas une sauvegarde de Salam.'); }
    return { donnees: verifier(d), sons: [], archive: null };
  }
  const h = f.open(FileMode.ReadOnly);
  try {
    const l = lireZip(h as Poignee), e = l.find((x) => x.nom === 'donnees.json');
    if (!e || e.taille > 50e6) throw new Error('Ce fichier n’est pas une sauvegarde de Salam.');
    const morceaux: Uint8Array[] = [];
    await extraire(h as Poignee, e, (b) => morceaux.push(b));
    const tout = new Uint8Array(e.taille); let o = 0; for (const b of morceaux) { tout.set(b, o); o += b.length; }
    return { donnees: verifier(JSON.parse(new TextDecoder().decode(tout))), sons: l.filter((x) => SON.test(x.nom)), archive: f };
  } finally { h.close(); }
}

/** remplace les données du téléphone ; l'app les relit quand on la rouvre (écran de _layout). Les sons d'abord : s'ils
 *  ne passent pas (place, archive abîmée), les données du téléphone n'ont pas bougé. */
export async function restaurer(s: Sauvegarde, avancement: (x: number) => void = () => {}) {
  if (s.archive && s.sons.length) {
    const total = Math.max(1, s.sons.reduce((a, e) => a + e.taille, 0));
    if (total * 1.05 > Paths.availableDiskSpace) throw new Error(`Il faut ${Math.ceil(total / 1e6)} Mo libres sur le téléphone.`);
    const h = s.archive.open(FileMode.ReadOnly);
    let fait = 0;
    try {
      for (const e of s.sons) {
        const parts = e.nom.split('/'), nom = parts.pop()!;
        const d = new Directory(Paths.document, ...parts);
        if (!d.exists) d.create({ intermediates: true });
        const tmp = new File(d, `${nom}.part`), f = new File(d, nom);
        if (tmp.exists) tmp.delete();
        tmp.create();
        const o = tmp.open(FileMode.ReadWrite);
        try { await extraire(h as Poignee, e, (b) => o.writeBytesSync(b), pause); }
        catch (x) { o.close(); tmp.delete(); throw x; }
        o.close();
        if (f.exists) f.delete();
        // une vieille séance qu'on vient de reprendre ne doit pas partir au ménage du prochain lancement
        if (nom === 'resume.json') { try { tmp.writeSync(JSON.stringify({ ...JSON.parse(tmp.textSync()), repris: Date.now() })); } catch { /* résumé illisible : gardé tel quel */ } }
        tmp.rename(nom);
        fait += e.taille; avancement(fait / total);
      }
    } finally { h.close(); }
  }
  const permis = s.archive ? [...FICHIERS, ...FICHES_VOIX] : FICHIERS;
  for (const n of permis) {
    let x = s.donnees.fichiers[n] as Record<string, unknown> | undefined;
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    // versets enregistrés sur ce téléphone et absents de l'archive : leur son est toujours là, on les garde
    if (FICHES_VOIX.includes(n)) x = { ...(lireJSON<Record<string, unknown>>(n) ?? {}), ...x };
    ecrireJSON(n, x);
  }
  oublierCopie();
  geler();
}
