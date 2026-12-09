import { useState } from 'react';
import type { FormEvent, MouseEvent as ReactMouseEvent } from 'react';
import type { CardSuit } from '../../domain/entities';
import { CARD_SUITS } from '../../domain/entities';
import { useMatchHistory } from '../hooks/useMatchHistory';
import { usePlayers } from '../hooks/usePlayers';
import { useProfile } from '../hooks/useProfile';
import { useSwipe } from '../hooks/useSwipe';
import { countRounds } from '../matchHistorySelectors';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { SectionHead } from '../components/SectionHead';

export interface ProfilePageProps {
  onOpenSettings: () => void;
  onOpenFriends: () => void;
  onOpenFavorites: () => void;
  onOpenGlossary: () => void;
}

type ProfileSheet = 'profile' | null;

const SUIT_LABELS: Record<CardSuit, string> = {
  '♠': 'Pique',
  '♥': 'Cœur',
  '♦': 'Carreau',
  '♣': 'Trèfle',
};

function isRedSuit(suit: CardSuit): boolean {
  return suit === '♥' || suit === '♦';
}

/**
 * Profil local : carte façon carte à jouer, chiffres réels du carnet, puis
 * entrées de menu réservées aux préférences qui ne sont pas encore portées par
 * l'application. La carte se retourne pour révéler l'édition du profil.
 */
export function ProfilePage({
  onOpenSettings,
  onOpenFriends,
  onOpenFavorites,
  onOpenGlossary,
}: ProfilePageProps) {
  const { players } = usePlayers();
  const history = useMatchHistory();
  const { pseudo, suit, initial, saveProfile } = useProfile();
  const [sheet, setSheet] = useState<ProfileSheet>(null);
  const [flipped, setFlipped] = useState(false);
  const [draftPseudo, setDraftPseudo] = useState(pseudo);
  const [draftSuit, setDraftSuit] = useState<CardSuit>(suit);
  const [saveError, setSaveError] = useState(false);

  function toggleFace() {
    setFlipped((value) => !value);
  }

  function handleCardClick(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('button, a, input, select, textarea, label')
    ) {
      return;
    }
    toggleFace();
  }

  const profileSwipe = useSwipe({
    onSwipeLeft: toggleFace,
    onSwipeRight: toggleFace,
  });

  const rounds = countRounds(history);

  const suitTone = isRedSuit(suit) ? 'red' : 'ink';

  function openProfileSheet() {
    setDraftPseudo(pseudo);
    setDraftSuit(suit);
    setSaveError(false);
    setSheet('profile');
  }

  function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saveProfile(draftPseudo, draftSuit)) {
      setSaveError(false);
      setSheet(null);
      setFlipped(false);
    } else {
      setSaveError(true);
    }
  }

  return (
    <main className="screen profile-screen">
      <div className="screen__header">
        <PageIntro
          label="Votre table, vos règles"
          title="Profil"
          subtitle="Des préférences stockées uniquement sur cet appareil."
        />
      </div>

      <div className="screen__body">
        <div
          className={`profile-card suit-${suitTone}${flipped ? ' is-flipped' : ''}`}
          data-suit={suit}
          onPointerDown={profileSwipe.onPointerDown}
          onClickCapture={profileSwipe.onClickCapture}
          onClick={handleCardClick}
        >
          <div className="profile-card__inner">
            <section
              className="profile-card__face profile-card__face--front"
              aria-labelledby="profile-card-title"
              aria-hidden={flipped}
              inert={flipped}
            >
              <span
                className="profile-card__corner profile-card__corner--top"
                aria-hidden="true"
              >
                {initial}
                <br />
                <b>{suit}</b>
              </span>
              <span
                className="profile-card__corner profile-card__corner--bottom"
                aria-hidden="true"
              >
                {initial}
                <br />
                <b>{suit}</b>
              </span>
              <div className="profile-monogram" aria-hidden="true">
                {initial}
                <span className="profile-monogram__suit">{suit}</span>
              </div>
              <h2 id="profile-card-title">{pseudo}</h2>
            </section>

            <section
              className="profile-card__face profile-card__face--back"
              aria-hidden={!flipped}
              inert={!flipped}
            >
              <div className="profile-card__back-actions">
                <Button aria-haspopup="dialog" onClick={openProfileSheet}>
                  <Icon name="settings" size={16} />
                  Modifier le profil
                </Button>
              </div>
            </section>
          </div>

        <button
          type="button"
          className="profile-card__flip-control"
          onClick={toggleFace}
        >
          Retourner la carte
        </button>
      </div>

      <SectionHead title="Votre carnet en chiffres" />
      <div className="profile-stats">
        <div>
          <strong>{history.length}</strong>
          <span>parties</span>
        </div>
        <div>
          <strong>{players.length}</strong>
          <span>joueurs notés</span>
        </div>
        <div>
          <strong>{rounds}</strong>
          <span>manches</span>
        </div>
      </div>

      <div className="menu-list">
        <button type="button" className="menu-row" onClick={onOpenSettings}>
          <Icon name="settings" size={19} />
          <span>Paramètres</span>
          <Icon name="chevron-right" size={18} />
        </button>

        <button type="button" className="menu-row" onClick={onOpenFriends}>
          <Icon name="people" size={19} />
          <span>Amis et groupes</span>
          <Icon name="chevron-right" size={18} />
        </button>

        <button type="button" className="menu-row" onClick={onOpenFavorites}>
          <Icon name="heart" size={19} />
          <span>Jeux favoris</span>
          <Icon name="chevron-right" size={18} />
        </button>

        <button type="button" className="menu-row" onClick={onOpenGlossary}>
          <Icon name="book" size={19} />
          <span>Glossaire</span>
          <Icon name="chevron-right" size={18} />
        </button>
      </div>

      {sheet === 'profile' && (
        <BottomSheet
          eyebrow="Profil local"
          title="Modifier le profil"
          onClose={() => setSheet(null)}
        >
          <form className="profile-form" onSubmit={submitProfile}>
            <div
              className={`sheet-symbol${
                isRedSuit(draftSuit) ? ' red' : ''
              }`}
              aria-hidden="true"
            >
              {draftSuit}
            </div>
            <label className="profile-form__field">
              Pseudo
              <input
                type="text"
                value={draftPseudo}
                maxLength={24}
                autoComplete="nickname"
                onChange={(event) => setDraftPseudo(event.target.value)}
              />
            </label>
            <div
              className="profile-form__suits"
              role="radiogroup"
              aria-label="Famille de cartes"
            >
              {CARD_SUITS.map((cardSuit) => (
                <label
                  key={cardSuit}
                  className={`profile-form__suit${
                    isRedSuit(cardSuit) ? ' is-red' : ''
                  }${draftSuit === cardSuit ? ' is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="profile-suit"
                    value={cardSuit}
                    checked={draftSuit === cardSuit}
                    aria-label={SUIT_LABELS[cardSuit]}
                    onChange={() => setDraftSuit(cardSuit)}
                  />
                  <span aria-hidden="true">{cardSuit}</span>
                </label>
              ))}
            </div>
            <p className="sheet-copy">
              Votre pseudo et votre famille de cartes restent stockés sur cet
              appareil.
            </p>
            {saveError && (
              <p className="form-error" role="alert">
                Le profil n’a pas pu être enregistré. Vérifiez l’espace de
                stockage de votre navigateur, puis réessayez.
              </p>
            )}
            <div className="profile-form__actions">
              <Button variant="secondary" onClick={() => setSheet(null)}>
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={!draftPseudo.trim()}
                aria-describedby="profile-pseudo-hint"
              >
                Enregistrer
              </Button>
              <span className="visually-hidden" id="profile-pseudo-hint">
                Le pseudo est obligatoire pour enregistrer le profil.
              </span>
            </div>
          </form>
        </BottomSheet>
      )}
      </div>
    </main>
  );
}
