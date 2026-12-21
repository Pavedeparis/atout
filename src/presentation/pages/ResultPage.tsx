import { useLayoutEffect } from 'react';
import type { ComputedState, Match } from '../../domain/entities';
import {
  SCORING_KIND_LABELS,
  formatRounds,
} from '../gameLabels';
import { formatShortTime, gameSuit } from '../gameVisuals';
import { useMatch } from '../hooks/useMatch';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { RankingList } from '../components/RankingList';

export interface ResultPageProps {
  matchId: string;
  onHome: () => void;
  /** Rejouer exactement la même table : même jeu, mêmes joueurs. */
  onReplay: (replayMatch: Match) => void;
}

interface ResultScreenProps {
  match: Match;
  computedState: ComputedState;
  onHome: () => void;
  onReplay: (replayMatch: Match) => void;
}

function ResultScreen({
  match,
  computedState,
  onHome,
  onReplay,
}: ResultScreenProps) {
  const game = match.gameSnapshot;
  const suit = gameSuit(game);
  const playerNames = new Map(
    match.players.map((player) => [player.id, player.name]),
  );
  const winnerNames = computedState.ranking
    .filter((entry) => entry.position === 1)
    .map((entry) => playerNames.get(entry.targetId) ?? entry.targetId);

  return (
    <main className="screen result-screen">
      <div className="result-mark">
        <span aria-hidden="true">{suit}</span>
        <i aria-hidden="true">◈</i>
      </div>

      {winnerNames.length === 0 ? (
        <h1>Partie terminée</h1>
      ) : winnerNames.length === 1 ? (
        <h1>
          {winnerNames[0]}
          <br />
          remporte la table
        </h1>
      ) : (
        <h1>
          {winnerNames.join(' · ')}
          <br />
          ex æquo
        </h1>
      )}

      <p className="subtitle">
        {formatRounds(match.rounds.length)} · {game.name}
      </p>

      <RankingList
        ranking={computedState.ranking}
        players={match.players}
        tracks={game.tracks}
        totals={computedState.totals}
        eliminated={computedState.eliminated}
      />

      <div className="result-summary">
        <span>
          Début
          <strong>{formatShortTime(match.startedAt)}</strong>
        </span>
        <span>
          Manches
          <strong>{match.rounds.length}</strong>
        </span>
        <span>
          Mode
          <strong>{SCORING_KIND_LABELS[game.scoring.kind]}</strong>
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

export function ResultPage({ matchId, onHome, onReplay }: ResultPageProps) {
  const { match, computedState, loadMatch } = useMatch();

  useLayoutEffect(() => {
    loadMatch(matchId);
  }, [loadMatch, matchId]);

  if (!match || !computedState) {
    return (
      <main className="screen result-screen">
        <h1>Résultat introuvable</h1>
        <p className="subtitle">
          Cette partie n’existe pas ou n’est plus disponible.
        </p>
        <Button onClick={onHome}>Retour au carnet</Button>
      </main>
    );
  }

  return (
    <ResultScreen
      key={match.id}
      match={match}
      computedState={computedState}
      onHome={onHome}
      onReplay={onReplay}
    />
  );
}
