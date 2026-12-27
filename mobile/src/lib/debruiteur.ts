// Débruiteur DeepFilterNet 3 (MIT ou Apache-2.0, Hendrik Schröter et al.), export ONNX « torchDF ».
// 16 Mo : téléchargé une seule fois à la demande depuis Hugging Face, gardé dans les documents de l'app.
// Seul le modèle est téléchargé : le son ne quitte jamais le téléphone.
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

const URL_MODELE = 'https://huggingface.co/kimtos-labs/denoiser-dfn3/resolve/main/denoiser_model.onnx';
const TAILLE = 16_104_687;
export const TAILLE_MO = Math.round(TAILLE / 1e6);

const dossier = () => { const d = new Directory(Paths.document, 'modeles'); if (!d.exists) d.create({ intermediates: true }); return d; };
const fichier = () => new File(dossier(), 'deepfilternet3.onnx');

type Etat = 'absent' | 'telechargement' | 'pret' | 'erreur';
let etat: Etat = (() => { try { const f = fichier(); return f.exists && f.size === TAILLE ? 'pret' : 'absent'; } catch { return 'absent'; } })();
const abonnes = new Set<() => void>();
const changer = (e: Etat) => { etat = e; abonnes.forEach((f) => f()); };
export const useDebruiteur = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => etat);

/** chemin du modèle s'il est prêt */
export const modeleDebruiteur = (): string | null => (etat === 'pret' ? fichier().uri : null);

export async function telechargerDebruiteur(): Promise<void> {
  if (etat === 'pret' || etat === 'telechargement') return;
  changer('telechargement');
  const tmp = new File(dossier(), 'deepfilternet3.part');
  try {
    if (tmp.exists) tmp.delete();
    await File.downloadFileAsync(URL_MODELE, tmp);
    if (tmp.size !== TAILLE) throw new Error(`taille inattendue : ${tmp.size}`);
    const f = fichier();
    if (f.exists) f.delete();
    tmp.moveSync(f);
    changer('pret');
  } catch (e) {
    try { if (tmp.exists) tmp.delete(); } catch { /* rien */ }
    changer('erreur');
    throw e;
  }
}
