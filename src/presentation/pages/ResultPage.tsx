import { useMatch } from '../hooks/useMatch';
import { usePlayers } from '../hooks/usePlayers';
import { RankingPodium } from '../components/RankingPodium';

export interface ResultPageProps {
  matchId: string;
  onHome: () => void;
  onReplay: (gameId: string) => void;
}

/**
 * Écran de résultat : podium et classement final calculés par le domaine,
 * accès à la bibliothèque et rejouer. Aucun calcul de score ici.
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

      <section className="rules-section" aria-labelledby="result-podium-title">
        <h2 id="result-podium-title">Classement</h2>

        <RankingPodium standings={standings} players={players} />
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
