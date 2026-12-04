import { usePlayers } from '../hooks/usePlayers';
import { useMatch } from '../hooks/useMatch';

export interface MatchPageProps {
  matchId: string;
  onBack: () => void;
}

/**
 * Écran provisoire d'une partie lancée.
 * Il charge la partie et son jeu via `useMatch`, puis affiche les participants
 * et leurs totaux. La saisie des manches sera ajoutée en V12 ; aucune règle
 * métier n'est dupliquée ici.
 */
export function MatchPage({ matchId, onBack }: MatchPageProps) {
  const { match, game, standings, error } = useMatch({ matchId });
  const { players } = usePlayers();

  if (!match || !game) {
    return (
      <main className="page match-page">
        <button type="button" className="link-button" onClick={onBack}>
          <span aria-hidden="true">←</span> Retour à la bibliothèque
        </button>
        <h1>Partie introuvable</h1>
        <p>{error ?? 'Cette partie n’existe pas ou n’est plus disponible.'}</p>
      </main>
    );
  }

  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );

  return (
    <main className="page match-page">
      <button type="button" className="link-button" onClick={onBack}>
        <span aria-hidden="true">←</span> Retour à la bibliothèque
      </button>

      <header className="match-page__header">
        <h1>{game.name}</h1>
        <p className="match-page__status">Partie en cours</p>
        <p className="match-page__intro">
          La partie est lancée. Aucune manche n’a encore été jouée.
        </p>
      </header>

      <section className="rules-section" aria-labelledby="match-players-title">
        <h2 id="match-players-title">Joueurs</h2>
        <ul className="match-players">
          {standings.map((standing) => (
            <li key={standing.player_id} className="match-player">
              <span className="match-player__name">
                {playerNames.get(standing.player_id) ?? standing.player_id}
              </span>
              <span className="match-player__score">
                {standing.score} {standing.score > 1 ? 'points' : 'point'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
