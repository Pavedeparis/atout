import { useId } from 'react';
import type { Game, Match, Player } from '../../domain/entities';
import { computeRoundScores } from '../../domain/rules/scoringRules';

export interface ScoreTableProps {
  game: Game;
  match: Match;
  /** Participants de la partie, dans l'ordre des sièges. */
  players: readonly Player[];
  /** Totaux déjà calculés par `useMatch` (`computeTotals`). */
  totals: Readonly<Record<string, number>>;
}

/**
 * Tableau des scores : une colonne par participant, une ligne par manche et
 * une ligne « Total ». Le composant ne calcule aucun total : il reçoit ceux du
 * hook et se contente de recalculer le détail de chaque manche via le domaine.
 */
export function ScoreTable({ game, match, players, totals }: ScoreTableProps) {
  const titleId = useId();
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
            </tr>
          </thead>

          <tbody>
            {orderedRounds.length === 0 && (
              <tr>
                <td
                  className="score-table__empty"
                  colSpan={players.length + 1}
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
                    <td key={player.id}>{scores[player.id] ?? 0}</td>
                  ))}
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
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
