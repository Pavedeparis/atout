import { useId } from 'react';
import type { ComputedState, Player, Track } from '../../domain/entities';
import { formatRankLabel } from '../gameLabels';

export type RankingEntry = ComputedState['ranking'][number];

export interface RankingListProps {
  /** Classement calculé par le domaine (`computedState.ranking`). */
  ranking: readonly RankingEntry[];
  players: readonly Player[];
  /** Compteurs du jeu, pour afficher les totaux (optionnel). */
  tracks?: readonly Track[];
  /** Totaux calculés (`computedState.totals`), requis pour afficher les scores. */
  totals?: ComputedState['totals'];
  /** Joueurs éliminés (`computedState.eliminated`), affichés en mention. */
  eliminated?: readonly string[];
  /** Titre de section, « Classement » par défaut. */
  title?: string;
}

/**
 * Classement complet, dans l'ordre des rangs calculés par le domaine.
 * Les rangs ex æquo restent ensemble et les joueurs inconnus sont affichés
 * avec leur identifiant. Sans `tracks`/`totals`, aucune valeur n'est inventée.
 */
export function RankingList({
  ranking,
  players,
  tracks,
  totals,
  eliminated = [],
  title = 'Classement',
}: RankingListProps) {
  const titleId = useId();

  if (ranking.length === 0) {
    return (
      <p className="ranking-list__empty" role="status">
        Aucun classement disponible.
      </p>
    );
  }

  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );
  const nameOf = (playerId: string) => playerNames.get(playerId) ?? playerId;
  const showScores =
    tracks !== undefined && tracks.length > 0 && totals !== undefined;

  return (
    <div className="ranking-list">
      <div className="section-head">
        <h2 id={titleId}>{title}</h2>
      </div>

      <ol className="ranking" aria-labelledby={titleId}>
        {ranking.map((entry) => {
          const isLeader = entry.position === 1;
          const isEliminated = eliminated.includes(entry.targetId);
          const scoreText = showScores
            ? tracks
                .map((track) => {
                  const value = totals[entry.targetId]?.[track.id] ?? 0;
                  return tracks.length === 1
                    ? String(value)
                    : `${track.label} ${value}`;
                })
                .join(' · ')
            : null;

          return (
            <li
              key={entry.targetId}
              className={`ranking__row${isLeader ? ' winner' : ''}`}
            >
              <span className="ranking__rank">
                {formatRankLabel(entry.position)}
              </span>
              <span className="ranking__name">
                <strong>{nameOf(entry.targetId)}</strong>
                {isEliminated && <small>Éliminé</small>}
              </span>
              {scoreText !== null && <b>{scoreText}</b>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
