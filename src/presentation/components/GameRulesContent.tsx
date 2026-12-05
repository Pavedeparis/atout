import { useId } from 'react';
import type { ReactNode } from 'react';
import type { Game } from '../../domain/entities';
import {
  formatCriterionAttribution,
  formatPoints,
  formatRoundLimit,
  formatRuleKey,
} from '../gameLabels';

export interface GameRulesContentProps {
  game: Game;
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

/**
 * Rendu partagé des règles et des critères d'un jeu.
 * Utilisé par la fiche jeu et par la modale ouverte en cours de partie afin
 * d'éviter toute divergence de présentation.
 */
export function GameRulesContent({ game }: GameRulesContentProps) {
  const criteriaTitleId = useId();
  const rulesTitleId = useId();

  const roundLimit = game.rules?.round_limit;
  const descriptiveRules = game.rules
    ? Object.entries(game.rules).filter(([key]) => key !== 'round_limit')
    : [];
  // Les critères ne sont pertinents que pour un jeu dont le score repose
  // réellement sur eux.
  const hasCriteria =
    game.scoring_kind === 'criteria' && Boolean(game.criteria?.length);
  const hasDescriptiveRules = descriptiveRules.length > 0;

  return (
    <>
      {hasCriteria && (
        <section className="rules-section" aria-labelledby={criteriaTitleId}>
          <h2 id={criteriaTitleId}>Critères de score</h2>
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

      <section className="rules-section" aria-labelledby={rulesTitleId}>
        <h2 id={rulesTitleId}>Règles</h2>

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
    </>
  );
}
