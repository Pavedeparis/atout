import type { Game, Match } from '../../domain/entities';
import { formatRounds, MATCH_STATUS_LABELS } from '../gameLabels';
import { Icon } from './Icon';

export interface ResumeMatchEntry {
  match: Match;
  game: Game;
}

export interface ResumeMatchBannerProps {
  matches: readonly ResumeMatchEntry[];
  onResume: (matchId: string) => void;
}

/**
 * Liste des parties reprenables (en cours ou en pause).
 * Le parent décide où placer le titre de section ; ce composant ne rend que
 * les cartes de reprise.
 */
export function ResumeMatchBanner({
  matches,
  onResume,
}: ResumeMatchBannerProps) {
  if (matches.length === 0) {
    return null;
  }

  return (
    <ul className="resume-list">
      {matches.map(({ match, game }) => (
        <li key={match.id}>
          <button
            type="button"
            className="resume-card"
            aria-label={`Reprendre ${game.name}`}
            onClick={() => onResume(match.id)}
          >
            <div>
              <p className="eyebrow">
                <span className="status-dot" aria-hidden="true" />
                {MATCH_STATUS_LABELS[match.status]}
              </p>
              <strong className="resume-card__title">{game.name}</strong>
              <p>
                {match.participants.length} joueurs ·{' '}
                {match.rounds.length === 0
                  ? 'aucune manche'
                  : formatRounds(match.rounds.length)}
              </p>
            </div>
            <span className="round-button">
              <Icon name="chevron-right" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
