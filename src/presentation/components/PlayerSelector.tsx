import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { Player } from '@/domain/entities';
import { Button } from './Button';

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
 * sont déléguées aux callbacks. Les cases non cochées sont désactivées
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
    <section className="player-selector" aria-label="Joueurs">
      <p className="player-selector__count" role="status" aria-live="polite">
        Joueurs sélectionnés : {selectedIds.length} / {formatBounds(min, max)}
      </p>

      {players.length === 0 ? (
        <p className="player-selector__empty">
          Aucun joueur enregistré. Ajoutez-en un ci-dessous.
        </p>
      ) : (
        <ul className="player-selector__list">
          {players.map((player) => {
            const checked = selectedIds.includes(player.id);
            const checkboxId = `${inputId}-${player.id}`;
            return (
              <li key={player.id}>
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && maxReached}
                  onChange={() => onTogglePlayer(player.id)}
                />
                <label htmlFor={checkboxId}>{player.name}</label>
              </li>
            );
          })}
        </ul>
      )}

      {maxReached && (
        <p className="player-selector__warning" role="status">
          Maximum de {max} joueurs atteint : un nouveau joueur sera enregistré
          mais ne sera pas sélectionné.
        </p>
      )}

      <div className="player-selector__add">
        <form onSubmit={handleSubmit}>
          <label htmlFor={inputId}>Nouveau joueur</label>
          <input
            id={inputId}
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={name.trim() === ''}
          >
            Ajouter
          </Button>
        </form>
      </div>
    </section>
  );
}