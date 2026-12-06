import { useEffect, useId, useRef, useState } from 'react';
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

export interface ScoreTableProps {
  game: Game;
  match: Match;
  /** Participants de la partie, dans l'ordre des sièges. */
  players: readonly Player[];
  /** Totaux déjà calculés par `useMatch` (`computeTotals`). */
  totals: Readonly<Record<string, number>>;
  /**
   * Modifie une manche existante. L'action n'est proposée que pour une partie
   * `in_progress` ; sans callback, le tableau reste en lecture seule.
   */
  onEditRound?: (position: number, input: RoundInputPayload) => boolean;
}

/**
 * Tableau des scores : une colonne par participant, une ligne par manche et
 * une ligne « Total ». Le composant ne calcule aucun total : il reçoit ceux du
 * hook et se contente de recalculer le détail de chaque manche via le domaine.
 * Une manche peut être corrigée depuis sa ligne via `onEditRound`.
 */
export function ScoreTable({
  game,
  match,
  players,
  totals,
  onEditRound,
}: ScoreTableProps) {
  const titleId = useId();
  const [editingPosition, setEditingPosition] = useState<number | null>(null);
  const editButtonRefs = useRef(new Map<number, HTMLButtonElement>());
  const focusAfterEdit = useRef<number | null>(null);
  const playerIds = players.map((player) => player.id);
  const orderedRounds = [...match.rounds].sort(
    (a, b) => a.position - b.position,
  );
  const participantById = new Map(
    match.participants.map((participant) => [
      participant.player_id,
      participant,
    ]),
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
      <section className="score-table-section" aria-labelledby={titleId}>
        <h2 id={titleId}>Scores</h2>
        <p className="rules__empty">Aucun participant dans cette partie.</p>
      </section>
    );
  }

  return (
    <section className="score-table-section" aria-labelledby={titleId}>
      <h2 id={titleId}>Scores</h2>

      {game.scoring_kind === 'hierarchy' && (
        <p className="form-hint">
          Les manches affichent les rangs saisis ; le total affiche les points.
        </p>
      )}

      {editingRound && canEdit && (
        <RoundInput
          key={`edit-round-${editingRound.position}`}
          game={game}
          players={players}
          initialInput={editingRound.input}
          title={`Modifier la manche ${editingRound.position}`}
          submitLabel="Enregistrer la manche"
          autoFocus
          onCancel={() => closeEditor(editingRound.position)}
          onSubmit={(input) =>
            handleEditSubmit(editingRound.position, input)
          }
        />
      )}

      <div className="score-table-wrapper">
        <table className="score-table">
          <caption className="score-table__caption">
            Détail des manches et totaux de la partie
          </caption>
          <thead>
            <tr>
              <th scope="col">Manche</th>
              {players.map((player) => {
                const participant = participantById.get(player.id);

                return (
                  <th key={player.id} scope="col">
                    <span className="score-table__player">
                      {player.name}
                    </span>
                    {participant?.active === false && (
                      <span className="badge badge--eliminated">Éliminé</span>
                    )}
                  </th>
                );
              })}
              {canEdit && <th scope="col">Actions</th>}
            </tr>
          </thead>

          <tbody>
            {orderedRounds.length === 0 && (
              <tr>
                <td
                  className="score-table__empty"
                  colSpan={players.length + (canEdit ? 2 : 1)}
                >
                  Aucune manche jouée pour le moment.
                </td>
              </tr>
            )}

            {orderedRounds.map((round) => {
              const scores = computeRoundScores(
                game,
                playerIds,
                round.input,
              );

              return (
                <tr key={round.position}>
                  <th scope="row">{round.position}</th>
                  {players.map((player) => (
                    <td key={player.id}>
                      {game.scoring_kind === 'hierarchy'
                        ? formatHierarchyRank(round.input, player.id)
                        : (scores[player.id] ?? 0)}
                    </td>
                  ))}
                  {canEdit && (
                    <td>
                      <Button
                        variant="secondary"
                        className="score-table__edit"
                        aria-label={`Modifier la manche ${round.position}`}
                        ref={(node) => {
                          if (node) {
                            editButtonRefs.current.set(round.position, node);
                          } else {
                            editButtonRefs.current.delete(round.position);
                          }
                        }}
                        onClick={() => setEditingPosition(round.position)}
                      >
                        Modifier
                      </Button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {players.map((player) => (
                <td key={player.id}>{totals[player.id] ?? 0}</td>
              ))}
              {canEdit && <td aria-hidden="true" />}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
