import { useEffect, useRef, useState } from 'react';
import type {
  Game,
  Match,
  Player,
  RoundInput as RoundInputPayload,
} from '../../domain/entities';
import {
  computeRoundScores,
  resolveRankLabel,
} from '../../domain/rules/scoringRules';
import { Button } from './Button';
import { RoundInput } from './RoundInput';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Affiche le rang saisi pour une manche de type `hierarchy`. */
function formatHierarchyRank(input: unknown, playerId: string): string {
  const rank = isRecord(input) ? input[playerId] : undefined;

  return typeof rank === 'number' && Number.isInteger(rank) && rank >= 1
    ? resolveRankLabel(rank)
    : '—';
}

/**
 * Classe les joueurs d'une manche dans l'ordre de ses scores, en respectant le
 * sens de victoire du jeu. L'ordre des sièges sert de départage à égalité.
 */
function orderPlayersByRoundScore(
  game: Game,
  players: readonly Player[],
  scores: Readonly<Record<string, number>>,
): Player[] {
  const seatIndex = new Map(
    players.map((player, index) => [player.id, index]),
  );

  return [...players].sort((a, b) => {
    const difference = (scores[a.id] ?? 0) - (scores[b.id] ?? 0);

    if (difference !== 0) {
      return game.winning_direction === 'lowest' ? difference : -difference;
    }

    return (seatIndex.get(a.id) ?? 0) - (seatIndex.get(b.id) ?? 0);
  });
}

export interface MatchHistoryProps {
  game: Game;
  match: Match;
  /** Participants de la partie, dans l'ordre des sièges. */
  players: readonly Player[];
  /**
   * Modifie une manche existante. L'action n'est proposée que pour une partie
   * `in_progress` ; sans callback, l'historique reste en lecture seule.
   */
  onEditRound?: (position: number, input: RoundInputPayload) => boolean;
}

/**
 * Historique des manches, toujours déplié. Chaque manche peut être corrigée
 * depuis sa ligne. Le composant ne calcule aucun total : il se contente
 * d'afficher le détail recalculé par le domaine.
 */
export function MatchHistory({
  game,
  match,
  players,
  onEditRound,
}: MatchHistoryProps) {
  const [editingPosition, setEditingPosition] = useState<number | null>(null);
  const editButtonRefs = useRef(new Map<number, HTMLButtonElement>());
  const focusAfterEdit = useRef<number | null>(null);
  const playerIds = players.map((player) => player.id);
  const orderedRounds = [...match.rounds].sort(
    (a, b) => a.position - b.position,
  );
  const canEdit = match.status === 'in_progress' && onEditRound !== undefined;
  const editingRound =
    editingPosition === null
      ? null
      : (orderedRounds.find((round) => round.position === editingPosition) ??
        null);

  useEffect(() => {
    if (editingPosition !== null) {
      return;
    }

    const position = focusAfterEdit.current;
    if (position === null) {
      return;
    }

    focusAfterEdit.current = null;
    editButtonRefs.current.get(position)?.focus();
  }, [editingPosition]);

  function closeEditor(returnFocusTo: number | null) {
    focusAfterEdit.current = returnFocusTo;
    setEditingPosition(null);
  }

  function handleEditSubmit(
    position: number,
    input: RoundInputPayload,
  ): boolean {
    if (!onEditRound) {
      return false;
    }

    const saved = onEditRound(position, input);
    if (saved) {
      closeEditor(position);
    }
    return saved;
  }

  if (players.length === 0) {
    return (
      <section className="match-history" aria-label="Historique des manches">
        <p className="match-history__count">
          Aucun participant dans cette partie.
        </p>
      </section>
    );
  }

  return (
    <section className="match-history" aria-label="Historique des manches">
      <p className="match-history__count">
        {orderedRounds.length === 0
          ? 'Aucune manche jouée pour le moment.'
          : `${orderedRounds.length} ${
              orderedRounds.length > 1 ? 'manches' : 'manche'
            } enregistrée${orderedRounds.length > 1 ? 's' : ''}`}
      </p>

      {editingRound && canEdit && (
        <RoundInput
          key={`edit-round-${editingRound.position}`}
          game={game}
          players={players}
          initialInput={editingRound.input}
          title={`Corriger la manche ${editingRound.position}`}
          submitLabel="Enregistrer la manche"
          autoFocus
          onCancel={() => closeEditor(editingRound.position)}
          onSubmit={(input) =>
            handleEditSubmit(editingRound.position, input)
          }
        />
      )}

      {orderedRounds.length > 0 && (
        <ul className="match-history__list">
          {orderedRounds.map((round) => {
            const scores = computeRoundScores(
              game,
              playerIds,
              round.input,
            );
            const orderedRoundPlayers = orderPlayersByRoundScore(
              game,
              players,
              scores,
            );

            return (
              <li key={round.position} className="match-history__round">
                <div className="match-history__round-head">
                  <strong>Manche {round.position}</strong>
                  {canEdit && (
                    <Button
                      variant="link"
                      className="match-history__edit"
                      aria-label={`Corriger la manche ${round.position}`}
                      ref={(node) => {
                        if (node) {
                          editButtonRefs.current.set(round.position, node);
                        } else {
                          editButtonRefs.current.delete(round.position);
                        }
                      }}
                      onClick={() => setEditingPosition(round.position)}
                    >
                      Corriger
                    </Button>
                  )}
                </div>

                <ul className="match-history__scores">
                  {orderedRoundPlayers.map((player) => (
                    <li key={player.id}>
                      <span>{player.name}</span>
                      <b>
                        {game.scoring_kind === 'hierarchy'
                          ? formatHierarchyRank(round.input, player.id)
                          : (scores[player.id] ?? 0)}
                      </b>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
