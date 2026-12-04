import { useId } from 'react';
import type { Player, Standing } from '../../domain/entities';
import { formatPoints } from '../gameLabels';
import { resolveRankLabel } from '../../domain/rules/scoringRules';

export interface RankingPodiumProps {
  standings: readonly Standing[];
  players: readonly Player[];
}

function podiumRankClass(rank: number): string {
  const visualRank = Math.min(Math.max(rank, 1), 3);
  return `ranking-podium__podium-item--rank-${visualRank}`;
}

/**
 * Classement final : podium des trois premiers rangs, puis liste complète.
 * Les rangs ex æquo restent ensemble et les joueurs inconnus sont affichés
 * avec leur identifiant, sans jamais masquer une ligne du classement.
 */
export function RankingPodium({ standings, players }: RankingPodiumProps) {
  const podiumTitleId = useId();
  const fullTitleId = useId();

  if (standings.length === 0) {
    return (
      <p className="ranking-podium__empty">Aucun classement disponible.</p>
    );
  }

  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );
  const nameOf = (playerId: string) =>
    playerNames.get(playerId) ?? playerId;
  const podiumStandings = standings.filter(
    (standing) => standing.rank <= 3,
  );

  return (
    <div className="ranking-podium">
      <h3 id={podiumTitleId}>Podium</h3>

      <ol
        className="ranking-podium__podium"
        aria-labelledby={podiumTitleId}
      >
        {podiumStandings.map((standing) => (
          <li
            key={standing.player_id}
            className={`ranking-podium__podium-item ${podiumRankClass(
              standing.rank,
            )}${
              standing.is_winner
                ? ' ranking-podium__podium-item--winner'
                : ''
            }`}
          >
            <span className="ranking-podium__rank">
              {resolveRankLabel(standing.rank)}
            </span>
            <span className="ranking-podium__name">
              {nameOf(standing.player_id)}
            </span>
            <span className="ranking-podium__score">
              {formatPoints(standing.score)}
            </span>
            <span className="ranking-podium__badges">
              {standing.tied && <span className="badge">Ex æquo</span>}
              {standing.is_winner && (
                <span className="badge badge--winner">Vainqueur</span>
              )}
            </span>
          </li>
        ))}
      </ol>

      <h3 id={fullTitleId}>Classement complet</h3>

      <ol
        className="ranking-podium__full"
        aria-labelledby={fullTitleId}
      >
        {standings.map((standing) => (
          <li
            key={standing.player_id}
            className={`ranking-podium__full-row${
              standing.is_winner
                ? ' ranking-podium__full-row--winner'
                : ''
            }`}
          >
            <span className="ranking-podium__rank">
              {resolveRankLabel(standing.rank)}
            </span>
            <span className="ranking-podium__name">
              {nameOf(standing.player_id)}
            </span>
            <span className="ranking-podium__score">
              {formatPoints(standing.score)}
            </span>
            <span className="ranking-podium__badges">
              {standing.tied && <span className="badge">Ex æquo</span>}
              {standing.is_winner && (
                <span className="badge badge--winner">Vainqueur</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
