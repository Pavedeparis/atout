import type { Match } from '../../domain/entities';
import { useMatch } from '../hooks/useMatch';
import { usePlayers } from '../hooks/usePlayers';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { RankingList } from '../components/RankingList';
import {
  formatRounds,
  SCORING_KIND_LABELS,
} from '../gameLabels';
import { formatShortTime, gameSuit } from '../gameVisuals';

export interface ResultPageProps {
  matchId: string;
  onHome: () => void;
  /** Rejouer exactement la même table : même jeu, mêmes joueurs. */
  onReplay: (replayMatch: Match) => void;
}

/**
 * Écran de résultat : classement final complet calculé par le domaine,
 * accès au carnet et rejouer. Aucun calcul de score ici.
 */
export function ResultPage({ matchId, onHome, onReplay }: ResultPageProps) {
  const { match, game, standings, error } = useMatch({ matchId });
  const { players } = usePlayers();

  if (!match || !game) {
    return (
      <main className="screen result-screen">
        <h1>Résultat introuvable</h1>
        <p className="subtitle">
          {error ?? 'Cette partie n’existe pas ou n’est plus disponible.'}
        </p>
        <Button onClick={onHome}>Retour au carnet</Button>
      </main>
    );
  }

  const playerNames = new Map(
    players.map((player) => [player.id, player.name]),
  );
  const nameOf = (playerId: string) =>
    playerNames.get(playerId) ?? playerId;
  const winners = standings.filter((standing) => standing.is_winner);
  const suit = gameSuit(game);

  return (
    <main className="screen result-screen">
      <div className="result-mark">
        <span aria-hidden="true">{suit}</span>
        <i aria-hidden="true">◆</i>
      </div>

      <p className="eyebrow">La partie est notée</p>

      {winners.length === 0 ? (
        <h1>Partie terminée</h1>
      ) : winners.length === 1 ? (
        <h1>
          {nameOf(winners[0].player_id)}
          <br />
          remporte la table
        </h1>
      ) : (
        <h1>
          {winners.map((standing) => nameOf(standing.player_id)).join(' · ')}
          <br />
          ex æquo
        </h1>
      )}

      <p className="subtitle">
        {formatRounds(match.rounds.length)} · {game.name}
      </p>

      <RankingList standings={standings} players={players} />

      <div className="result-summary">
        <span>
          Début
          <strong>{formatShortTime(match.started_at)}</strong>
        </span>
        <span>
          Manches
          <strong>{match.rounds.length}</strong>
        </span>
        <span>
          Mode
          <strong>{SCORING_KIND_LABELS[game.scoring_kind]}</strong>
        </span>
      </div>

      <Button onClick={onHome}>
        Fermer le carnet
        <Icon name="book" size={18} />
      </Button>
      <Button
        variant="secondary"
        className="result-replay"
        onClick={() => onReplay(match)}
      >
        Rejouer cette table
      </Button>
    </main>
  );
}
