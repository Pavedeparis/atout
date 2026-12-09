import { useState } from 'react';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { PlaceholderPanel } from '../components/PlaceholderPanel';
import { SegmentedTabs } from '../components/SegmentedTabs';

export interface FriendsPageProps {
  onBack: () => void;
}

type FriendsTab = 'friends' | 'groups';

const FRIENDS_TABS = [
  { id: 'friends', label: 'Amis' },
  { id: 'groups', label: 'Groupes' },
] as const satisfies readonly { id: FriendsTab; label: string }[];

export function FriendsPage({ onBack }: FriendsPageProps) {
  const [tab, setTab] = useState<FriendsTab>('friends');

  return (
    <main className="screen friends-screen">
      <div className="flow-header">
        <button className="icon-button" type="button" aria-label="Retour au profil" onClick={onBack}>
          <Icon name="arrow-left" />
        </button>
      </div>

      <PageIntro
        label="La table est toujours meilleure à plusieurs"
        title="Amis"
        subtitle="Retrouvez ici vos partenaires et vos groupes de jeu."
      />

      <SegmentedTabs
        items={FRIENDS_TABS}
        value={tab}
        onChange={setTab}
        ariaLabel="Amis et groupes"
        className="friends-tabs"
      />

      {tab === 'friends' ? (
        <section
          id="friends-panel"
          role="tabpanel"
          aria-labelledby="friends-tab"
        >
          <PlaceholderPanel
            suit="♥"
            title="Les amis arrivent"
            text="La gestion des amis suppose des comptes et un partage entre appareils. Cet écran est prêt à les accueillir, sans simuler de données."
          >
            <Button
              variant="secondary"
              disabled
              aria-describedby="friends-add-hint"
            >
              <Icon name="user-plus" size={18} />
              Ajouter un ami
            </Button>
            <span className="visually-hidden" id="friends-add-hint">
              Fonction indisponible sans comptes ni partage entre appareils.
            </span>
          </PlaceholderPanel>
        </section>
      ) : (
        <section
          id="groups-panel"
          role="tabpanel"
          aria-labelledby="groups-tab"
        >
          <PlaceholderPanel
            suit="♣"
            title="Groupes de jeu"
            text="Les groupes de joueurs locaux existent dans les règles, mais pas encore comme objets persistés. La création de groupes sera ajoutée avec l’agenda."
          >
            <Button
              variant="secondary"
              disabled
              aria-describedby="groups-add-hint"
            >
              <Icon name="people" size={18} />
              Ajouter un groupe
            </Button>
            <span className="visually-hidden" id="groups-add-hint">
              Fonction indisponible tant que les groupes ne sont pas persistés.
            </span>
          </PlaceholderPanel>
        </section>
      )}
    </main>
  );
}
