import type { GameEvent, Match } from '../entities';

/**
 * Ajoute un événement à une partie en cours ou en pause, après validation.
 * Ne clôture jamais la partie automatiquement : la fin reste pilotée par
 * `finishMatchIfOver` ou `finishMatch`.
 */
export function addEvent(
  match: Match,
  event: GameEvent,
  updatedAt: string,
): Match {
  if (match.status !== 'playing' && match.status !== 'paused') {
    throw new Error(
      'Seule une partie en cours ou en pause peut recevoir un événement.',
    );
  }

  if (typeof updatedAt !== 'string' || updatedAt.trim() === '') {
    throw new Error('La date de mise à jour doit être non vide.');
  }

  if (typeof event.id !== 'string' || event.id.trim() === '') {
    throw new Error("L'identifiant de l'événement doit être non vide.");
  }

  if (match.events.some((candidate) => candidate.id === event.id)) {
    throw new Error(`Identifiant d'événement en double : "${event.id}".`);
  }

  if (typeof event.at !== 'string' || event.at.trim() === '') {
    throw new Error("La date de l'événement doit être non vide.");
  }

  if (event.round !== undefined) {
    const roundExists = match.rounds.some(
      (round) => round.n === event.round,
    );
    if (!Number.isInteger(event.round) || !roundExists) {
      throw new Error(`Manche inconnue pour l'événement : "${event.round}".`);
    }
  }

  const playerIds = new Set(match.players.map((player) => player.id));

  switch (event.kind) {
    case 'eliminated':
    case 'returned': {
      if (!playerIds.has(event.playerId)) {
        throw new Error(
          `Joueur inconnu pour l'événement : "${event.playerId}".`,
        );
      }
      break;
    }
    case 'note': {
      if (typeof event.text !== 'string' || event.text.trim() === '') {
        throw new Error("Le texte d'une note doit être non vide.");
      }
      break;
    }
    default: {
      const kind = (event as { kind?: unknown }).kind;
      throw new Error(`Type d'événement inconnu : "${String(kind)}".`);
    }
  }

  return {
    ...match,
    events: [...match.events, { ...event }],
    updatedAt,
  };
}
