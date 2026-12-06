import type { Game, Match } from '../../domain/entities';
import { formatRounds, MATCH_STATUS_LABELS } from '../gameLabels';
import { Button } from './Button';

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

  const includesPaused = matches.some(
    ({ match }) => match.status === 'paused',
  );
  const intro =
    matches.length === 1
      ? matches[0].match.status === 'paused'
        ? 'Une partie est en pause. Reprenez-la là où vous l’avez laissée.'
        : 'Une partie est en cours. Reprenez-la là où vous l’avez laissée.'
      : includesPaused
        ? 'Plusieurs parties sont en cours ou en pause. Choisissez celle à reprendre.'
        : 'Plusieurs parties sont en cours. Choisissez celle à reprendre.';

  return (
    <section className="resume-banner" aria-labelledby="resume-banner-title">
      <div className="resume-banner__header">
        <h2 id="resume-banner-title">Reprendre une partie</h2>
        <p className="resume-banner__intro">{intro}</p>
      </div>

      <ul className="resume-banner__list">
        {matches.map(({ match, game }) => (
          <li key={match.id} className="resume-banner__item">
            <div className="resume-banner__details">
              <div className="resume-banner__title">
                <p className="resume-banner__game">{game.name}</p>
                {match.status === 'paused' && (
                  <span className="badge badge--paused">
                    {MATCH_STATUS_LABELS.paused}
                  </span>
                )}
              </div>
              <p className="resume-banner__meta">
                {match.rounds.length === 0
                  ? 'Aucune manche jouée'
                  : `${formatRounds(match.rounds.length)} déjà jouée${
                      match.rounds.length > 1 ? 's' : ''
                    }`}
              </p>
            </div>
            <Button onClick={() => onResume(match.id)}>Reprendre</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
