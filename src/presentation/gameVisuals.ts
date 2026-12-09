import type { Game } from '../domain/entities';

export type Accent = 'ink' | 'red' | 'gold';

/**
 * Signes et couleurs décoratifs des jeux.
 * Le domaine ne porte pas de visuel : cette correspondance reste strictement
 * dans la présentation et ne modifie aucune règle.
 */
export function gameSuit(game: Game): string {
  switch (game.scoring_kind) {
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
  switch (game.scoring_kind) {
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
