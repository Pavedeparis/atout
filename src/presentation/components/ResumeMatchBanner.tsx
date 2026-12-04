import type { Game, Match } from '../../domain/entities';
import { formatRounds } from '../gameLabels';

export interface ResumeMatchEntry {
  match: Match;
  game: Game;
}

export interface ResumeMatchBannerProps {
  matches: readonly ResumeMatchEntry[];
  onResume: (matchId: string) => void;
}

/**
 * Bandeau de reprise affiché dans la bibliothèque.
 * Il ne montre que les parties reçues (les plus récentes) et délègue la
 * navigation au parent via `onResume`.
 */
export function ResumeMatchBanner({
  matches,
  onResume,
}: ResumeMatchBannerProps) {
  if (matches.length === 0) {
    return null;
  }

  return (
    <section className="resume-banner" aria-labelledby="resume-banner-title">
      <div className="resume-banner__header">
        <h2 id="resume-banner-title">Reprendre une partie</h2>
        <p className="resume-banner__intro">
          {matches.length === 1
            ? 'Une partie est en cours. Reprenez-la là où vous l’avez laissée.'
            : 'Plusieurs parties sont en cours. Choisissez celle à reprendre.'}
        </p>
      </div>

      <ul className="resume-banner__list">
        {matches.map(({ match, game }) => (
          <li key={match.id} className="resume-banner__item">
            <div className="resume-banner__details">
              <p className="resume-banner__game">{game.name}</p>
              <p className="resume-banner__meta">
                {match.rounds.length === 0
                  ? 'Aucune manche jouée'
                  : `${formatRounds(match.rounds.length)} déjà jouée${
                      match.rounds.length > 1 ? 's' : ''
                    }`}
              </p>
            </div>
            <button
              type="button"
              className="button button--primary"
              onClick={() => onResume(match.id)}
            >
              Reprendre
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
