import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Player } from '../../domain/entities';
import { playerAccent, playerInitials } from '../gameVisuals';
import { Button } from './Button';
import { Icon } from './Icon';

export interface PlayerSelectorProps {
  players: readonly Player[];
  /** Identifiants cochés, dans l'ordre de sélection (l'ordre définit les places). */
  selectedIds: readonly string[];
  min: number;
  max: number;
  onTogglePlayer: (playerId: string) => void;
  /**
   * Crée un joueur. Renvoie le joueur créé (ou le joueur existant en cas de doublon),
   * ou `null` si le nom est refusé : le champ n'est vidé que si un joueur est renvoyé.
   */
  onAddPlayer: (name: string) => Player | null;
}

/** Formate les bornes : « 3–8 », ou « 4 » si min = max. */
function formatBounds(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}

/**
 * Sélection des participants et ajout rapide d'un joueur.
 * Affichage uniquement : aucune règle métier, la création et la sélection
 * sont déléguées aux callbacks. Les joueurs non sélectionnés sont désactivés
 * une fois le maximum atteint.
 */
export function PlayerSelector({
  players,
  selectedIds,
  min,
  max,
  onTogglePlayer,
  onAddPlayer,
}: PlayerSelectorProps) {
  const [name, setName] = useState('');
  const inputId = useId();
  const titleId = useId();
  const warningId = useId();
  const addHintId = useId();
  const maxReached = selectedIds.length >= max;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim() === '') return;
    const created = onAddPlayer(name);
    if (created !== null) {
      setName('');
    }
  }

  return (
    <section className="player-selector" aria-labelledby={titleId}>
      <div className="player-selector__head">
        <div>
          <p className="eyebrow">Autour de la table</p>
          <h2 id={titleId}>Qui joue ?</h2>
        </div>
        <p className="player-selector__count" role="status" aria-live="polite">
          {selectedIds.length} / {formatBounds(min, max)}
        </p>
      </div>

      {players.length === 0 ? (
        <p className="player-selector__empty">
          Aucun joueur enregistré. Ajoutez-en un ci-dessous.
        </p>
      ) : (
        <ul className="player-fields">
          {players.map((player, index) => {
            const checked = selectedIds.includes(player.id);
            const position = selectedIds.indexOf(player.id);
            const disabled = !checked && maxReached;

            return (
              <li key={player.id}>
                <button
                  type="button"
                  className={`player-field${checked ? ' selected' : ''}`}
                  aria-pressed={checked}
                  disabled={disabled}
                  aria-describedby={disabled ? warningId : undefined}
                  onClick={() => onTogglePlayer(player.id)}
                >
                  <span
                    className={`player-monogram${
                      checked
                        ? ' player-monogram--index'
                        : ` accent-${playerAccent(index)}`
                    }`}
                    aria-hidden="true"
                  >
                    {checked ? position + 1 : playerInitials(player.name)}
                  </span>
                  <span className="player-field__copy">
                    <strong>{player.name}</strong>
                    <small>{checked ? 'À table' : 'Ajouter'}</small>
                  </span>
                  <span className="player-field__state">
                    <Icon name={checked ? 'check' : 'plus'} size={18} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {maxReached && (
        <p
          className="player-selector__warning"
          id={warningId}
          role="status"
        >
          Maximum de {max} joueurs atteint : un nouveau joueur sera enregistré
          mais ne sera pas sélectionné.
        </p>
      )}

      <div className="player-selector__add">
        <form
          className="player-field player-field--add"
          onSubmit={handleSubmit}
        >
          <span className="player-field__index">
            <Icon name="user-plus" size={18} />
          </span>
          <label className="player-field__copy" htmlFor={inputId}>
            <small>Nouveau joueur</small>
            <input
              id={inputId}
              type="text"
              value={name}
              placeholder="Prénom"
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <Button
            type="submit"
            variant="icon"
            aria-label="Ajouter le joueur"
            aria-describedby={addHintId}
            disabled={name.trim() === ''}
          >
            <Icon name="plus" size={19} />
          </Button>
          <span className="visually-hidden" id={addHintId}>
            Saisissez un prénom pour activer l’ajout.
          </span>
        </form>
      </div>
    </section>
  );
}
