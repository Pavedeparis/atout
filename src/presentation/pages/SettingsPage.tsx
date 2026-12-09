import { PlaceholderPage } from '../components/PlaceholderPage';

export interface SettingsPageProps {
  onBack: () => void;
}

export function SettingsPage({ onBack }: SettingsPageProps) {
  return (
    <PlaceholderPage
      label="Application"
      title="Paramètres"
      subtitle="Les réglages de votre carnet."
      suit="♣"
      placeholderTitle="Les paramètres arrivent"
      placeholderText="Les thèmes et la gestion des données stockées ne sont pas encore configurables. Les parties restent pour l’instant dans le stockage local du navigateur."
      backLabel="Retour au profil"
      onBack={onBack}
    />
  );
}
