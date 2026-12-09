import { useId } from 'react';
import type { Player, Standing } from '../../domain/entities';
import { formatPoints } from '../gameLabels';
import { resolveRankLabel } from '../../domain/rules/scoringRules';

export interface RankingListProps {
  standings: readonly Standing[];
  players: readonly Player[];
}

/**
 * Classement final complet, dans l'ordre des rangs calculés par le domaine.
 * Les rangs ex æquo restent ensemble et les joueurs inconnus sont affichés
 * avec leur identifiant.
 */
export function RankingList({ standings, players }: RankingListProps) {
  const titleId = useId();

  if (standings.length === 0) {
    return (
      <p className="ranking-list__empty" role="status">
        Aucun classement disponible.
      </p>
    );
  }

  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );
  const nameOf = (playerId: string) =>
    playerNames.get(playerId) ?? playerId;

  return (
    <div className="ranking-list">
      <div className="section-head">
        <h2 id={titleId}>Classement</h2>
      </div>

      <ol className="ranking" aria-labelledby={titleId}>
        {standings.map((standing) => (
          <li
            key={standing.player_id}
            className={`ranking__row${
              standing.is_winner ? ' winner' : ''
            }`}
          >
            <span className="ranking__rank">
              {resolveRankLabel(standing.rank)}
            </span>
            <span className="ranking__name">
              <strong>{nameOf(standing.player_id)}</strong>
            </span>
            <b>{formatPoints(standing.score)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
