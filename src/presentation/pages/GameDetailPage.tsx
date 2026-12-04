import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type {
  Criterion,
  CriterionAttribution,
  EndCondition,
  Game,
  RankingMode,
  RoundLimit,
  WinningDirection,
} from '../../domain/entities';
import { useGames } from '../hooks/useGames';
import { formatPlayerRange, SCORING_KIND_LABELS } from '../gameLabels';

export interface GameDetailPageProps {
  gameId: string;
  onBack: () => void;
  onSetupMatch: () => void;
}

const WINNING_DIRECTION_LABELS: Record<WinningDirection, string> = {
  highest: 'Le plus haut gagne',
  lowest: 'Le plus bas gagne',
};

const RANKING_MODE_LABELS: Record<RankingMode, string> = {
  score: 'Au score',
  elimination: 'Par élimination',
};

const END_CONDITION_LABELS: Record<EndCondition, string> = {
  rounds: 'Après les manches prévues',
  target_score: 'Score cible',
  last_active_player: 'Dernier joueur actif',
  manual: 'Fin manuelle',
};

const ATTRIBUTION_LABELS: Record<CriterionAttribution, string> = {
  most: 'Majorité',
  each: 'Chaque réalisation',
  per_unit: 'Par unité',
};

const RULE_KEY_LABELS: Record<string, string> = {
  objective: 'Objectif',
  deck: 'Matériel',
  play_rules: 'Déroulement',
  pass_direction: 'Distribution',
  scoring_details: 'Détail des points',
  deal_and_play: 'Distribution et jeu',
  scopa_rule: 'Règle de la Scopa',
  end_of_deal: 'Fin de donne',
  special_mechanics: 'Mécaniques spéciales',
  special_cards: 'Cartes spéciales',
  slap_rule: 'Règle de la tape',
  ranks: 'Rangs',
  description: 'Description',
  varies_each_round: 'Varie à chaque manche',
  papayoo_card: 'Carte Payoo',
  payoo_suit_cards: 'Cartes de la couleur Payoo',
  penalty_cards: 'Cartes pénalisantes',
  clear_pile: 'Vider la défausse',
  revolution: 'Révolution',
  social_exchange: 'Échange social',
  as: 'As',
  roi: 'Roi',
  dame: 'Dame',
  valet: 'Valet',
};

function formatEndCondition(game: Game): string {
  switch (game.end_condition) {
    case 'rounds':
      return END_CONDITION_LABELS.rounds;
    case 'target_score':
      return game.target_score === null
        ? END_CONDITION_LABELS.target_score
        : `Score cible : ${game.target_score}`;
    case 'last_active_player':
      return END_CONDITION_LABELS.last_active_player;
    case 'manual':
      return END_CONDITION_LABELS.manual;
    default: {
      const exhaustiveCheck: never = game.end_condition;
      return exhaustiveCheck;
    }
  }
}

function formatRounds(count: number): string {
  return `${count} ${count > 1 ? 'manches' : 'manche'}`;
}

function formatRoundLimit(limit: RoundLimit): string[] {
  switch (limit.type) {
    case 'fixed':
      return [formatRounds(limit.rounds)];
    case 'per_player':
      return [`${formatRounds(limit.rounds)} par joueur`];
    case 'by_player_count':
      return limit.ranges.map(
        (range) =>
          `${formatPlayerRange(range.min, range.max)} : ${formatRounds(range.rounds)}`,
      );
    case 'chosen': {
      const bounds =
        limit.min !== undefined && limit.max !== undefined
          ? `${limit.min} à ${limit.max}`
          : limit.min !== undefined
            ? `minimum ${limit.min}`
            : limit.max !== undefined
              ? `maximum ${limit.max}`
              : 'libre';

      return [`Nombre choisi au lancement (${bounds})`];
    }
    default: {
      const exhaustiveCheck: never = limit;
      return exhaustiveCheck;
    }
  }
}

function formatCriterionAttribution(criterion: Criterion): string {
  const base = ATTRIBUTION_LABELS[criterion.attribution];

  if (criterion.attribution !== 'most' || criterion.tie_policy === undefined) {
    return base;
  }

  return `${base} (${
    criterion.tie_policy === 'none'
      ? 'aucun point en cas d’égalité'
      : 'points partagés en cas d’égalité'
  })`;
}

function formatPoints(points: number): string {
  return `${points} ${points > 1 ? 'points' : 'point'}`;
}

function formatRuleKey(key: string): string {
  const known = RULE_KEY_LABELS[key];

  if (known) {
    return known;
  }

  const words = key.replace(/_/g, ' ');
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function renderRuleValue(value: unknown): ReactNode {
  if (value === null || value === undefined) {
    return <span className="rules__empty">—</span>;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return <p className="rules__text">{value}</p>;
  }

  if (typeof value === 'boolean') {
    return <p className="rules__text">{value ? 'Oui' : 'Non'}</p>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="rules__empty">—</span>;
    }

    return (
      <ul className="rules__list">
        {value.map((item, index) => (
          <li key={index}>{renderRuleValue(item)}</li>
        ))}
      </ul>
    );
  }

  if (isRecord(value)) {
    const entries = Object.entries(value);

    if (entries.length === 0) {
      return <span className="rules__empty">—</span>;
    }

    return (
      <dl className="rules__sublist">
        {entries.map(([key, child]) => (
          <div key={key} className="rules__row">
            <dt>{formatRuleKey(key)}</dt>
            <dd>{renderRuleValue(child)}</dd>
          </div>
        ))}
      </dl>
    );
  }

  return null;
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="link-button" onClick={onBack}>
      <span aria-hidden="true">←</span> Retour à la bibliothèque
    </button>
  );
}

/**
 * Fiche d'un jeu : métadonnées, critères et règles descriptives.
 * La page gère explicitement le cas d'un identifiant inconnu.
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
        <BackButton onBack={onBack} />
        <h1>Jeu introuvable</h1>
        <p>
          Ce jeu n’existe pas ou n’est plus disponible dans la bibliothèque.
        </p>
      </main>
    );
  }

  const roundLimit = game.rules?.round_limit;
  const descriptiveRules = game.rules
    ? Object.entries(game.rules).filter(([key]) => key !== 'round_limit')
    : [];
  const hasCriteria = Boolean(game.criteria?.length);
  const hasDescriptiveRules = descriptiveRules.length > 0;

  return (
    <main className="page detail-page">
      <BackButton onBack={onBack} />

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
          <button
            type="button"
            className="button button--primary"
            onClick={onSetupMatch}
          >
            Préparer la partie
          </button>
        </div>
      </header>

      {hasCriteria && (
        <section className="rules-section" aria-labelledby="criteria-title">
          <h2 id="criteria-title">Critères de score</h2>
          <div className="criteria-table-wrapper">
            <table className="criteria-table">
              <thead>
                <tr>
                  <th scope="col">Critère</th>
                  <th scope="col">Points</th>
                  <th scope="col">Attribution</th>
                </tr>
              </thead>
              <tbody>
                {game.criteria?.map((criterion) => (
                  <tr key={criterion.id}>
                    <td>{criterion.label}</td>
                    <td>{formatPoints(criterion.points)}</td>
                    <td>{formatCriterionAttribution(criterion)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rules-section" aria-labelledby="rules-title">
        <h2 id="rules-title">Règles</h2>

        {!roundLimit && !hasDescriptiveRules && (
          <p className="rules__empty">
            Aucune règle détaillée n’est disponible pour ce jeu.
          </p>
        )}

        {roundLimit && (
          <section className="rules-subsection">
            <h3>Nombre de manches</h3>
            <ul className="rules__list">
              {formatRoundLimit(roundLimit).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        {descriptiveRules.map(([key, value]) => (
          <section key={key} className="rules-subsection">
            <h3>{formatRuleKey(key)}</h3>
            {renderRuleValue(value)}
          </section>
        ))}
      </section>
    </main>
  );
}
