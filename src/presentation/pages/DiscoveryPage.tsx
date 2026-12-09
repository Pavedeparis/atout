import { PlaceholderPage } from '../components/PlaceholderPage';

export interface DiscoveryPageProps {
  onBack: () => void;
}

export function DiscoveryPage({ onBack }: DiscoveryPageProps) {
  return (
    <PlaceholderPage
      label="Découverte"
      title="Quel jeu est fait pour vous ?"
      subtitle="Un questionnaire pour choisir la prochaine table."
      suit="♥"
      placeholderTitle="La découverte arrive"
      placeholderText="Le questionnaire de recommandation n’existe pas encore dans le domaine. Cet emplacement est réservé à la future découverte de jeu."
      backLabel="Retour à l’accueil"
      onBack={onBack}
    />
  );
}
