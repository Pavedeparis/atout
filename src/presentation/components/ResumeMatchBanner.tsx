import type { Match } from '../../domain/entities';
import { formatRounds, MATCH_STATUS_LABELS } from '../gameLabels';
import { Icon } from './Icon';

export interface ResumeMatchBannerProps {
  /** Parties reprenables (en cours ou en pause). */
  matches: readonly Match[];
  onResume: (matchId: string) => void;
}

/**
 * Liste des parties reprenables (en cours ou en pause).
 * Le parent décide où placer le titre de section ; ce composant ne rend que
 * les cartes de reprise. Le nom du jeu vient de l'instantané de la partie.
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
      {matches.map((match) => {
        const gameName = match.gameSnapshot.name;

        return (
          <li key={match.id}>
            <button
              type="button"
              className="resume-card"
              aria-label={`Reprendre ${gameName}`}
              onClick={() => onResume(match.id)}
            >
              <div>
                <p className="resume-card__status">
                  <span className="status-dot" aria-hidden="true" />
                  {MATCH_STATUS_LABELS[match.status]}
                </p>
                <strong className="resume-card__title">{gameName}</strong>
                <p>
                  {match.players.length} joueurs ·{' '}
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
        );
      })}
    </ul>
  );
}
