import { PlaceholderPage } from '../components/PlaceholderPage';

export interface FavoritesPageProps {
  onBack: () => void;
}

export function FavoritesPage({ onBack }: FavoritesPageProps) {
  return (
    <PlaceholderPage
      label="Votre sélection"
      title="Favoris"
      subtitle="Vos jeux préférés, bientôt réunis ici."
      suit="♥"
      placeholderTitle="Les favoris arrivent"
      placeholderText="Les favoris ne sont pas encore enregistrés dans le domaine. Cet espace est réservé à la sélection rapide de vos jeux préférés."
      backLabel="Retour au profil"
      onBack={onBack}
    />
  );
}
