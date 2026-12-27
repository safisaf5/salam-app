// Traduction française du sens des versets (Muhammad Hamidullah, copie de Tanzil), dans la numérotation de la lecture ouverte.
import type { Riwaya } from './preferences';

const HAFS: { fr: string[][] } = require('../donnees/traduction.json');
// Warsh : la même traduction, rangée selon sa numérotation (scripts/traduction_warsh.mjs) ; vide quand le sens du verset
// Hafs se termine au verset Warsh suivant
const WARSH: { fr: string[][] } = require('../donnees/traduction_warsh.json');

export const traductionDe = (s: number, v: number, riwaya: Riwaya): string => (riwaya === 'warsh' ? WARSH : HAFS).fr[s - 1]?.[v - 1] ?? '';
