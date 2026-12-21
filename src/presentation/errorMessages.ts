import type { Game, Player } from '../domain/entities';

/** Message affichable pour une erreur inconnue. */
export function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message.trim() !== ''
    ? error.message
    : 'Une erreur inattendue est survenue.';
}

function replaceQuoted(message: string, id: string, label: string): string {
  if (id === label) {
    return message;
  }

  return message.split(`"${id}"`).join(`"${label}"`);
}

/**
 * Rend les messages du domaine plus lisibles : les identifiants techniques de
 * joueurs, de champs et de paramètres sont remplacés par leurs noms ou libellés.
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

  if (game) {
    for (const field of [...game.fields, ...game.finalFields]) {
      formatted = replaceQuoted(formatted, field.id, field.label);
    }

    for (const param of game.params) {
      formatted = replaceQuoted(formatted, param.id, param.label);
    }
  }

  return formatted;
}
