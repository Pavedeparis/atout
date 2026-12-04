import { useMatch } from '../hooks/useMatch';
import { usePlayers } from '../hooks/usePlayers';
import { formatPoints } from '../gameLabels';
import { resolveRankLabel } from '../../domain/rules/scoringRules';

export interface ResultPageProps {
  matchId: string;
  onHome: () => void;
  onReplay: (gameId: string) => void;
}

/**
 * Écran de résultat minimal : classement final, accès à la bibliothèque et
 * rejouer. L'écran sera enrichi en V13 (podium, reprise), mais il boucle déjà
 * le parcours de fin de partie.
 */
export function ResultPage({ matchId, onHome, onReplay }: ResultPageProps) {
  const { match, game, standings, error } = useMatch({ matchId });
  const { players } = usePlayers();

  if (!match || !game) {
    return (
      <main className="page result-page">
        <button type="button" className="link-button" onClick={onHome}>
          <span aria-hidden="true">←</span> Retour à la bibliothèque
        </button>
        <h1>Résultat introuvable</h1>
        <p>{error ?? 'Cette partie n’existe pas ou n’est plus disponible.'}</p>
      </main>
    );
  }

  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );
  const winners = standings.filter((standing) => standing.is_winner);
  const summary =
    winners.length === 0
      ? 'Aucun classement disponible.'
      : winners.length === 1
        ? `${playerNames.get(winners[0].player_id) ?? winners[0].player_id} remporte la partie.`
        : `Ex æquo : ${winners
            .map(
              (standing) =>
                playerNames.get(standing.player_id) ?? standing.player_id,
            )
            .join(', ')}.`;

  return (
    <main className="page result-page">
      <button type="button" className="link-button" onClick={onHome}>
        <span aria-hidden="true">←</span> Retour à la bibliothèque
      </button>

      <header className="result-page__header">
        <h1>Résultat — {game.name}</h1>
        <p className="result-page__summary">{summary}</p>
      </header>

      <section className="rules-section" aria-labelledby="result-ranking-title">
        <h2 id="result-ranking-title">Classement</h2>

        <ol className="result-ranking">
          {standings.map((standing) => (
            <li
              key={standing.player_id}
              className={`result-ranking__row${
                standing.is_winner ? ' result-ranking__row--winner' : ''
              }`}
            >
              <span className="result-ranking__rank">
                {resolveRankLabel(standing.rank)}
              </span>
              <span className="result-ranking__name">
                {playerNames.get(standing.player_id) ?? standing.player_id}
              </span>
              <span className="result-ranking__score">
                {formatPoints(standing.score)}
              </span>
              {standing.tied && (
                <span className="badge">Ex æquo</span>
              )}
              {standing.is_winner && (
                <span className="badge badge--winner">Vainqueur</span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <div className="result-page__actions">
        <button
          type="button"
          className="button button--primary"
          onClick={() => onReplay(game.id)}
        >
          Rejouer
        </button>
        <button type="button" className="button button--secondary" onClick={onHome}>
          Retour à la bibliothèque
        </button>
      </div>
    </main>
  );
}
