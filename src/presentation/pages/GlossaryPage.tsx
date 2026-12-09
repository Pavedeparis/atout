import { PlaceholderPage } from '../components/PlaceholderPage';

export interface GlossaryPageProps {
  onBack: () => void;
}

export function GlossaryPage({ onBack }: GlossaryPageProps) {
  return (
    <PlaceholderPage
      label="Termes spécifiques aux jeux"
      title="Glossaire"
      subtitle="Retrouvez ici les termes des jeux."
      suit="♥"
      placeholderTitle="Le glossaire arrive"
      placeholderText="Le glossaire général n’existe pas encore. Le vocabulaire propre à chaque jeu sera ajouté avec les fiches détaillées."
      backLabel="Retour au profil"
      onBack={onBack}
    />
  );
}
