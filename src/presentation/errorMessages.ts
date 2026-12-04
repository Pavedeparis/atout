import type { Game, Player } from '../domain/entities';

function replaceQuoted(message: string, id: string, label: string): string {
  if (id === label) {
    return message;
  }

  return message.split(`"${id}"`).join(`"${label}"`);
}

/**
 * Rend les messages du domaine plus lisibles : les identifiants techniques de
 * joueurs et de critères sont remplacés par leurs noms ou libellés.
 */
export function formatMatchError(
  message: string,
  players: readonly Player[],
  game: Game | null,
): string {
  let formatted = message;

  for (const player of players) {
    formatted = replaceQuoted(formatted, player.id, player.name);
  }

  for (const criterion of game?.criteria ?? []) {
    formatted = replaceQuoted(formatted, criterion.id, criterion.label);
  }

  return formatted;
}
