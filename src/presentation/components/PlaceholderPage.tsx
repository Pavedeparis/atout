import { Icon } from './Icon';
import { PageIntro } from './PageIntro';
import { PlaceholderPanel } from './PlaceholderPanel';

export interface PlaceholderPageProps {
  label: string;
  title: string;
  subtitle?: string;
  suit: string;
  placeholderTitle: string;
  placeholderText: string;
  backLabel?: string;
  onBack: () => void;
}

/**
 * Écran de flux réservé à une fonction absente du domaine. Il n'affiche que
 * l'en-tête de retour, l'introduction et un panneau explicite : aucune donnée
 * ni aucun comportement ne sont simulés.
 */
export function PlaceholderPage({
  label,
  title,
  subtitle,
  suit,
  placeholderTitle,
  placeholderText,
  backLabel = 'Retour',
  onBack,
}: PlaceholderPageProps) {
  return (
    <main className="screen glossary-screen">
      <div className="flow-header">
        <button
          className="icon-button"
          type="button"
          aria-label={backLabel}
          onClick={onBack}
        >
          <Icon name="arrow-left" />
        </button>
      </div>

      <PageIntro label={label} title={title} subtitle={subtitle} />

      <PlaceholderPanel
        suit={suit}
        title={placeholderTitle}
        text={placeholderText}
      />
    </main>
  );
}
