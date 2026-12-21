import type { Game, ScoreSource } from '../domain/entities';
import type { GameFamily } from './gameLabels';

export type Accent = 'ink' | 'red' | 'gold';

function isCriteriaSource(source: ScoreSource): boolean {
  return (
    source.kind === 'maxField' ||
    source.kind === 'booleanBonus' ||
    source.kind === 'exclusiveBonus'
  );
}

/**
 * Famille visuelle d'un jeu, déduite de sa fiche (aucun champ graphique dans
 * le domaine). Les quatre familles reprennent les signes et accents de la V16.
 */
export function gameFamily(game: Game): GameFamily {
  if (game.scoring.kind === 'none') {
    return 'winner';
  }

  const sources = game.scoring.rules.map((rule) => rule.from);

  if (
    game.fields.some((field) => field.kind === 'rank') ||
    sources.some((source) => source.kind === 'rankTable')
  ) {
    return 'hierarchy';
  }

  if (sources.some(isCriteriaSource)) {
    return 'criteria';
  }

  return 'points';
}

export function gameSuit(game: Game): string {
  switch (gameFamily(game)) {
    case 'points':
      return '♦';
    case 'hierarchy':
      return '♠';
    case 'criteria':
      return '♣';
    case 'winner':
      return '♥';
  }
}

export function gameAccent(game: Game): Accent {
  switch (gameFamily(game)) {
    case 'points':
      return 'red';
    case 'hierarchy':
      return 'ink';
    case 'criteria':
      return 'gold';
    case 'winner':
      return 'red';
  }
}

export function playerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .slice(0, 2);

  if (parts.length === 0) {
    return '?';
  }

  return parts.map((part) => part.charAt(0).toUpperCase()).join('');
}

export function playerAccent(index: number): Accent {
  const accents: Accent[] = ['ink', 'red', 'gold'];
  return accents[index % accents.length];
}

export function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function formatShortTime(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
