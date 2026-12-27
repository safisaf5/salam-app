// Marques provisoires du suivi mot à mot (sans dépendance au téléphone, testable avec node).

/** sans les mots marqués « entendu » par le suivi : la correction du souffle décide de leur couleur ;
 *  renvoie le même objet s'il n'y en a pas (pas de rendu inutile) */
export function sansEntendu<T extends string>(e: Record<number, T>): Record<number, T> {
  let n: Record<number, T> | null = null;
  for (const k in e) if (e[k] === 'entendu') { n ??= { ...e }; delete n[k]; }
  return n ?? e;
}
