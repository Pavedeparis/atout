import { useMemo } from 'react';
import { useGames } from '../hooks/useGames';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { GameRulesContent } from '../components/GameRulesContent';
import {
  formatEndCondition,
  formatPlayerRange,
  RANKING_MODE_LABELS,
  SCORING_KIND_LABELS,
  WINNING_DIRECTION_LABELS,
} from '../gameLabels';

export interface GameDetailPageProps {
  gameId: string;
  onBack: () => void;
  onSetupMatch: () => void;
}

/**
 * Fiche d'un jeu : métadonnées, critères et règles descriptives.
 * La page gère explicitement le cas d'un identifiant inconnu et réutilise le
 * même rendu de règles que la modale ouverte en cours de partie.
 */
export function GameDetailPage({
  gameId,
  onBack,
  onSetupMatch,
}: GameDetailPageProps) {
  const { getGameById } = useGames();
  const game = useMemo(() => getGameById(gameId), [getGameById, gameId]);

  if (!game) {
    return (
      <main className="page detail-page">
        <BackButton onClick={onBack} />
        <h1>Jeu introuvable</h1>
        <p>
          Ce jeu n’existe pas ou n’est plus disponible dans la bibliothèque.
        </p>
      </main>
    );
  }

  return (
    <main className="page detail-page">
      <BackButton onClick={onBack} />

      <header className="detail-page__header">
        <h1>{game.name}</h1>
        <dl className="detail-page__meta">
          <div>
            <dt>Nombre de joueurs</dt>
            <dd>{formatPlayerRange(game.players_min, game.players_max)}</dd>
          </div>
          <div>
            <dt>Mode de comptage</dt>
            <dd>{SCORING_KIND_LABELS[game.scoring_kind]}</dd>
          </div>
          {game.scoring_kind !== 'winner' && (
            <div>
              <dt>Sens de victoire</dt>
              <dd>{WINNING_DIRECTION_LABELS[game.winning_direction]}</dd>
            </div>
          )}
          <div>
            <dt>Fin de partie</dt>
            <dd>{formatEndCondition(game)}</dd>
          </div>
          <div>
            <dt>Classement</dt>
            <dd>{RANKING_MODE_LABELS[game.ranking_mode]}</dd>
          </div>
        </dl>

        <div className="detail-page__actions">
          <Button onClick={onSetupMatch}>Préparer la partie</Button>
        </div>
      </header>

      <GameRulesContent game={game} />
    </main>
  );
}
