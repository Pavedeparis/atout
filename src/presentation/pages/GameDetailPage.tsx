import { useMemo, useState } from 'react';
import { useGames } from '../hooks/useGames';
import {
  formatEndCondition,
  formatPlayerRange,
  SCORING_KIND_LABELS,
} from '../gameLabels';
import { gameAccent, gameSuit } from '../gameVisuals';
import { BackButton } from '../components/BackButton';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { GameRulesContent } from '../components/GameRulesContent';
import { Icon } from '../components/Icon';
import { PlaceholderPanel } from '../components/PlaceholderPanel';

export interface GameDetailPageProps {
  gameId: string;
  onBack: () => void;
  onSetupMatch: () => void;
}

type DetailTab = 'rules' | 'variants' | 'glossary' | 'stats';

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'rules', label: 'Règles' },
  { id: 'variants', label: 'Variantes' },
  { id: 'glossary', label: 'Glossaire' },
  { id: 'stats', label: 'Statistiques' },
];

/**
 * Fiche d'un jeu : présentation, faits de table et règles réelles.
 * Les variantes et le glossaire restent des emplacements réservés : le
 * domaine ne les fournit pas encore.
 */
export function GameDetailPage({
  gameId,
  onBack,
  onSetupMatch,
}: GameDetailPageProps) {
  const { getGameById } = useGames();
  const game = useMemo(() => getGameById(gameId), [getGameById, gameId]);
  const [tab, setTab] = useState<DetailTab>('rules');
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
          <p className="eyebrow">{SCORING_KIND_LABELS[game.scoring_kind]}</p>
          <h1>{game.name}</h1>
          <p>
            {formatPlayerRange(game.players_min, game.players_max)} ·{' '}
            {formatEndCondition(game)}
          </p>
        </div>
      </div>

      <div className="detail-body">
        <div className="detail-facts">
          <span>
            <Icon name="people" />
            {formatPlayerRange(game.players_min, game.players_max)}
          </span>
          <span>
            <Icon name="dice" />
            {SCORING_KIND_LABELS[game.scoring_kind]}
          </span>
          <span>
            <Icon name="trophy" />
            {formatEndCondition(game)}
          </span>
        </div>

        <div
          className="segmented detail-tabs"
          role="group"
          aria-label="Sections de la fiche"
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              className={tab === item.id ? 'active' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="tab-content">
          {tab === 'rules' && <GameRulesContent game={game} />}
          {tab === 'variants' && (
            <PlaceholderPanel
              suit="♠"
              title="Les variantes arrivent"
              text="Aucune variante n’est décrite dans le catalogue actuel. Cet espace accueillera les règles alternatives du jeu."
            />
          )}
          {tab === 'glossary' && (
            <PlaceholderPanel
              suit="♣"
              title="Le glossaire se prépare"
              text="Le vocabulaire propre à chaque jeu n’est pas encore stocké. Cet espace lui est réservé."
            />
          )}
          {tab === 'stats' && (
            <PlaceholderPanel
              suit="♦"
              title="Les statistiques arrivent"
              text="Le catalogue ne fournit pas encore de statistiques par jeu. Cet espace accueillera les parties jouées, les scores et les tendances propres à ce jeu."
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
          eyebrow="Mise en place"
          title={`Adapter · ${game.name}`}
          onClose={() => setAdapterOpen(false)}
        >
          <p className="sheet-copy">
            L’adaptation de la partie (variantes, score cible, nombre de
            manches) n’est pas encore configurable au-delà des règles du
            catalogue. La préparation permet déjà de choisir les joueurs et,
            lorsque le jeu le prévoit, le nombre de manches.
          </p>
          <Button variant="secondary" onClick={() => setAdapterOpen(false)}>
            Fermer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}
