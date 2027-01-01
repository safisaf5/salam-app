// Passages de la Torah, des Psaumes et de l'Évangile en regard du Coran, et mots communs aux trois langues. Tirés des livres de
// recherche de l'auteur, chacun avec sa source (scripts/complements.py). La Bible est citée dans la traduction Segond de 1910.
export interface Annonce { id: string; livre: string; ref: string; texte: string; lecture: string; objection: string; force: 'solide' | 'discuté' | 'faible'; coran: string[]; source: string }
export interface MotCommun { sens: string; arabe: string; hebreu: string | null; arameen: string | null; racine: string; coran: string; bible: string; note?: string; faux_ami?: boolean }
export const FORCES: Record<Annonce['force'], string> = { solide: 'Texte clair, lecture qui se défend', discuté: 'Lecture discutée', faible: 'Rapprochement fragile' };
export const ANNONCES: Annonce[] = require('./annonces.json');
export const MOTS: MotCommun[] = require('./mots_communs.json');
