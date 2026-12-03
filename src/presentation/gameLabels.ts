import type { ScoringKind } from '../domain/entities';

/**
 * Libellés français partagés par les écrans de la bibliothèque.
 * Ce module ne contient aucune règle métier : uniquement de la présentation.
 */
export const SCORING_KIND_LABELS: Record<ScoringKind, string> = {
  points: 'Points',
  hierarchy: 'Hiérarchie',
  criteria: 'Critères',
  winner: 'Vainqueur',
};

export function formatPlayerRange(min: number, max: number): string {
  const noun = max > 1 ? 'joueurs' : 'joueur';
  return min === max ? `${min} ${noun}` : `${min} à ${max} ${noun}`;
}

export function formatGameCount(count: number): string {
  return `${count} ${count > 1 ? 'jeux' : 'jeu'}`;
}
