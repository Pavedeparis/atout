import type { Field, Game, ID, ParamValue, RuleText } from '../../domain/entities';
import {
  DEALER_LABELS,
  FIELD_KIND_LABELS,
  FIELD_PHASE_LABELS,
  PARAM_KIND_LABELS,
  formatEndConditionItem,
  formatFieldMeta,
  formatFieldScope,
  formatNumOrParamDetailed,
  formatParamBounds,
  formatParamDefault,
  formatPlayerRange,
  formatRanking,
  formatRuleKey,
  formatScoreRule,
} from '../gameLabels';

export interface GameRulesContentProps {
  game: Game;
  params?: Readonly<Record<ID, ParamValue>>;
}

function FieldsTable({
  fields,
  game,
  params,
  caption,
}: {
  fields: readonly Field[];
  game: Game;
  params?: Readonly<Record<ID, ParamValue>>;
  caption: string;
}) {
  return (
    <div className="criteria-table-wrapper">
      <table className="criteria-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Champ</th>
            <th scope="col">Type</th>
            <th scope="col">Portée</th>
            <th scope="col">Moment</th>
            <th scope="col">Précisions</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => {
            const meta = formatFieldMeta(field, game, params);
            return (
              <tr key={field.id}>
                <td>{field.label}</td>
                <td>{FIELD_KIND_LABELS[field.kind]}</td>
                <td>{formatFieldScope(field)}</td>
                <td>{FIELD_PHASE_LABELS[field.phase ?? 'after']}</td>
                <td>{meta.length > 0 ? meta.join(' · ') : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function isRuleRecord(value: RuleText): value is { [key: string]: RuleText } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmptyRuleValue(value: RuleText): boolean {
  if (typeof value === 'string') {
    return value.trim() === '';
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  if (isRuleRecord(value)) {
    return Object.values(value).every(isEmptyRuleValue);
  }
  return false;
}

function RuleValue({ value }: { value: RuleText }) {
  if (typeof value === 'string') {
    return <p className="rules__text">{value}</p>;
  }
  if (typeof value === 'boolean') {
    return <p className="rules__text">{value ? 'Oui' : 'Non'}</p>;
  }
  if (Array.isArray(value)) {
    return (
      <ul className="rules__list">
        {value.map((item, index) => (
          <li key={index}>
            <RuleValue value={item} />
          </li>
        ))}
      </ul>
    );
  }
  const entries = Object.entries(value).filter(
    ([, child]) => !isEmptyRuleValue(child),
  );
  if (entries.length === 0) {
    return null;
  }
  return (
    <dl className="rules__sublist">
      {entries.map(([key, child]) => (
        <div key={key} className="rules__row">
          <dt>{formatRuleKey(key)}</dt>
          <dd>
            <RuleValue value={child} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Rendu partagé des règles d'un jeu, piloté par la fiche du domaine :
 * règles rédigées, participants, réglages, compteurs, champs de saisie,
 * calcul du score, conditions de fin et classement. Utilisé par la fiche jeu
 * et par la feuille de règles ouverte en cours de partie.
 */
export function GameRulesContent({ game, params }: GameRulesContentProps) {
  const descriptiveRules = game.rules
    ? Object.entries(game.rules).filter(
        ([, value]) => !isEmptyRuleValue(value),
      )
    : [];

  return (
    <>
      {descriptiveRules.length > 0 ? (
        descriptiveRules.map(([key, value]) => (
          <section key={key} className="rules-block">
            <h2 className="rules-block__title">{formatRuleKey(key)}</h2>
            <RuleValue value={value} />
          </section>
        ))
      ) : (
        <p className="rules__empty">
          Aucune règle détaillée n’est disponible pour ce jeu.
        </p>
      )}

      {game.description !== undefined && game.description.trim() !== '' && (
        <section className="rules-block">
          <h2 className="rules-block__title">Présentation</h2>
          <p className="rules__text">{game.description}</p>
        </section>
      )}

      <section className="rules-block">
        <h2 className="rules-block__title">Autour de la table</h2>
        <dl className="rules__sublist">
          <div className="rules__row">
            <dt>Participants</dt>
            <dd>
              {formatPlayerRange(
                game.participants.min,
                game.participants.max,
              )}
            </dd>
          </div>
          <div className="rules__row">
            <dt>Déroulement</dt>
            <dd>Partie en manches</dd>
          </div>
          {game.roundPlan.dealer !== undefined && (
            <div className="rules__row">
              <dt>Distribution</dt>
              <dd>{DEALER_LABELS[game.roundPlan.dealer]}</dd>
            </div>
          )}
          {game.roundPlan.cardsPerRound !== undefined && (
            <div className="rules__row">
              <dt>Cartes par manche</dt>
              <dd>{game.roundPlan.cardsPerRound}</dd>
            </div>
          )}
        </dl>
      </section>

      {game.params.length > 0 && (
        <section className="rules-block">
          <h2 className="rules-block__title">Réglages</h2>
          <div className="criteria-table-wrapper">
            <table className="criteria-table">
              <caption className="visually-hidden">
                Réglages de {game.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Réglage</th>
                  <th scope="col">Type</th>
                  <th scope="col">Défaut</th>
                  <th scope="col">Bornes</th>
                </tr>
              </thead>
              <tbody>
                {game.params.map((param) => (
                  <tr key={param.id}>
                    <td>{param.label}</td>
                    <td>{PARAM_KIND_LABELS[param.kind]}</td>
                    <td>{formatParamDefault(param)}</td>
                    <td>{formatParamBounds(param)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {game.tracks.length > 0 && (
        <section className="rules-block">
          <h2 className="rules-block__title">Compteurs</h2>
          <div className="criteria-table-wrapper">
            <table className="criteria-table">
              <caption className="visually-hidden">
                Compteurs de {game.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Compteur</th>
                  <th scope="col">Initial</th>
                  <th scope="col">Minimum</th>
                  <th scope="col">Maximum</th>
                </tr>
              </thead>
              <tbody>
                {game.tracks.map((track) => (
                  <tr key={track.id}>
                    <td>{track.label}</td>
                    <td>
                      {formatNumOrParamDetailed(track.initial, game, params)}
                    </td>
                    <td>
                      {track.min === undefined
                        ? '—'
                        : formatNumOrParamDetailed(track.min, game, params)}
                    </td>
                    <td>
                      {track.max === undefined
                        ? '—'
                        : formatNumOrParamDetailed(track.max, game, params)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {game.fields.length > 0 && (
        <section className="rules-block">
          <h2 className="rules-block__title">Saisie des manches</h2>
          <FieldsTable
            fields={game.fields}
            game={game}
            params={params}
            caption={`Champs de saisie des manches de ${game.name}`}
          />
        </section>
      )}

      {game.finalFields.length > 0 && (
        <section className="rules-block">
          <h2 className="rules-block__title">Saisie de fin de partie</h2>
          <FieldsTable
            fields={game.finalFields}
            game={game}
            params={params}
            caption={`Champs de saisie de fin de partie de ${game.name}`}
          />
        </section>
      )}

      <section className="rules-block">
        <h2 className="rules-block__title">Calcul du score</h2>
        {game.scoring.kind === 'rules' &&
        game.scoring.rules.length > 0 ? (
          <ul className="rules__list">
            {game.scoring.rules.map((rule, index) => (
              <li key={`${rule.track}-${index}`}>
                {formatScoreRule(rule, game, params)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rules__text">
            Aucun score automatique : les saisies sont conservées telles
            quelles.
          </p>
        )}
      </section>

      <section className="rules-block">
        <h2 className="rules-block__title">Fin de partie</h2>
        {game.end.length > 0 ? (
          <ul className="rules__list">
            {game.end.map((condition, index) => (
              <li key={`${condition.kind}-${index}`}>
                {formatEndConditionItem(condition, game, params)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rules__text">
            La partie s’arrête à la demande de la table.
          </p>
        )}
      </section>

      <section className="rules-block">
        <h2 className="rules-block__title">Classement</h2>
        <p className="rules__text">
          {formatRanking(game.ranking, game)}
        </p>
      </section>
    </>
  );
}
