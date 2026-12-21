import { useMemo, useState } from 'react';
import {
  SCORING_KIND_LABELS,
  formatEndCondition,
  formatPlayerRange,
} from '../gameLabels';
import { gameAccent, gameSuit } from '../gameVisuals';
import { useGames } from '../hooks/useGames';
import { BackButton } from '../components/BackButton';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { GameRulesContent } from '../components/GameRulesContent';
import { Icon } from '../components/Icon';
import { PlaceholderPanel } from '../components/PlaceholderPanel';
import { SegmentedTabs } from '../components/SegmentedTabs';

export interface GamePageProps {
  gameId: string;
  onBack: () => void;
  onSetupMatch: () => void;
}

type GameTab = 'rules' | 'variants' | 'glossary' | 'stats';

const TABS = [
  { id: 'rules', label: 'Règles' },
  { id: 'variants', label: 'Variantes' },
  { id: 'glossary', label: 'Glossaire' },
  { id: 'stats', label: 'Statistiques' },
] as const satisfies readonly { id: GameTab; label: string }[];

export function GamePage({ gameId, onBack, onSetupMatch }: GamePageProps) {
  const { getGameById } = useGames();
  const game = useMemo(() => getGameById(gameId), [getGameById, gameId]);
  const [tab, setTab] = useState<GameTab>('rules');
  const [adapterOpen, setAdapterOpen] = useState(false);

  if (!game) {
    return (
      <main className="screen detail-screen detail-screen--error">
        <BackButton onClick={onBack} label="Retour" />
        <h1>Jeu introuvable</h1>
        <p className="subtitle">
          Ce jeu n’existe pas ou n’est plus disponible dans la bibliothèque.
        </p>
      </main>
    );
  }

  const suit = gameSuit(game);

  return (
    <main className="screen detail-screen">
      <div
        className={`detail-hero accent-${gameAccent(game)}`}
        data-suit={suit}
      >
        <button
          className="icon-button hero-back"
          type="button"
          aria-label="Retour"
          onClick={onBack}
        >
          <Icon name="arrow-left" />
        </button>
        <span className="hero-suit" aria-hidden="true">
          {suit}
        </span>
        <div>
          <h1>{game.name}</h1>
          <p>
            {formatPlayerRange(game.participants.min, game.participants.max)} ·{' '}
            {formatEndCondition(game)}
          </p>
        </div>
      </div>

      <div className="detail-body">
        <div className="detail-facts">
          <span>
            <Icon name="people" />
            {formatPlayerRange(game.participants.min, game.participants.max)}
          </span>
          <span>
            <Icon name="dice" />
            {SCORING_KIND_LABELS[game.scoring.kind]}
          </span>
          <span>
            <Icon name="trophy" />
            {formatEndCondition(game)}
          </span>
        </div>

        <SegmentedTabs
          items={TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Sections de la fiche"
          variant="group"
          className="detail-tabs"
        />

        <div className="tab-content">
          {tab === 'rules' && <GameRulesContent game={game} />}
          {tab === 'variants' && (
            <PlaceholderPanel
              suit="♦"
              title="Variantes indisponibles"
              text="Le catalogue actuel ne décrit pas de variante pour ce jeu."
            />
          )}
          {tab === 'glossary' && (
            <PlaceholderPanel
              suit="♣"
              title="Glossaire indisponible"
              text="Le vocabulaire propre à ce jeu n’est pas encore renseigné."
            />
          )}
          {tab === 'stats' && (
            <PlaceholderPanel
              suit="♥"
              title="Statistiques indisponibles"
              text="Les statistiques par jeu ne sont pas encore calculées."
            />
          )}
        </div>
      </div>

      <div className="sticky-action detail-actions">
        <Button
          variant="secondary"
          aria-haspopup="dialog"
          onClick={() => setAdapterOpen(true)}
        >
          <Icon name="settings" size={18} />
          Adapter
        </Button>
        <Button onClick={onSetupMatch}>
          Lancer la partie
          <span className="button-suit" aria-hidden="true">
            {suit}
          </span>
        </Button>
      </div>

      {adapterOpen && (
        <BottomSheet
          title={`Adapter · ${game.name}`}
          onClose={() => setAdapterOpen(false)}
        >
          <p className="sheet-copy">
            Les variantes et les réglages de la partie ne sont pas encore
            configurables ici. Les règles du catalogue s’appliquent telles
            quelles.
          </p>
          <Button variant="secondary" onClick={() => setAdapterOpen(false)}>
            Fermer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}
