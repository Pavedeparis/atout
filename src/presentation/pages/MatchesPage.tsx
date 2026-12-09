import { useMemo, useState } from 'react';
import { useMatchHistory } from '../hooks/useMatchHistory';
import { usePlayers } from '../hooks/usePlayers';
import { useResumableMatches } from '../hooks/useResumableMatches';
import { useSwipe } from '../hooks/useSwipe';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { GameSuitBadge } from '../components/GameSuitBadge';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { PlaceholderPanel } from '../components/PlaceholderPanel';
import { SegmentedTabs } from '../components/SegmentedTabs';
import {
  formatPoints,
  formatRounds,
  MATCH_STATUS_LABELS,
} from '../gameLabels';
import { formatShortDate } from '../gameVisuals';
import {
  buildHistoryRows,
  buildHistoryStats,
} from '../matchHistorySelectors';

export interface MatchesPageProps {
  onOpenMatch: (matchId: string) => void;
  onResumeMatch: (matchId: string) => void;
}

type MatchesView = 'history' | 'stats' | 'agenda';
type HistoryMode = 'active' | 'finished';

const MATCH_VIEW_IDS: MatchesView[] = ['history', 'stats', 'agenda'];
const MATCH_VIEWS = [
  { id: 'history', label: 'Historique' },
  { id: 'stats', label: 'Statistiques' },
  { id: 'agenda', label: 'Agenda' },
] as const satisfies readonly { id: MatchesView; label: string }[];
const HISTORY_MODES = [
  { id: 'active', label: 'En cours' },
  { id: 'finished', label: 'Terminées' },
] as const satisfies readonly { id: HistoryMode; label: string }[];
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

/**
 * Carnet des parties : historique réel des parties terminées, statistiques
 * dérivées de ces mêmes données, et emplacement réservé pour l'agenda.
 */
export function MatchesPage({ onOpenMatch, onResumeMatch }: MatchesPageProps) {
  const history = useMatchHistory();
  const resumableMatches = useResumableMatches();
  const { players } = usePlayers();
  const [view, setView] = useState<MatchesView>('history');
  const [historyMode, setHistoryMode] = useState<HistoryMode>('active');
  const [historyFiltersOpen, setHistoryFiltersOpen] = useState(false);

  const viewIndex = MATCH_VIEW_IDS.indexOf(view);
  const viewSwipe = useSwipe({
    onSwipeLeft: () => {
      const next = MATCH_VIEW_IDS[viewIndex + 1];
      if (next) {
        setView(next);
      }
    },
    onSwipeRight: () => {
      const previous = MATCH_VIEW_IDS[viewIndex - 1];
      if (previous) {
        setView(previous);
      }
    },
  });

  const playerNames = useMemo(
    () => new Map(players.map((player) => [player.id, player.name])),
    [players],
  );

  const historyRows = useMemo(
    () => buildHistoryRows(history, playerNames),
    [history, playerNames],
  );

  const stats = useMemo(() => buildHistoryStats(history), [history]);

  const championName = stats.championId
    ? (playerNames.get(stats.championId) ?? stats.championId)
    : null;

  const activitySummary = WEEKDAYS.map(
    (day, index) =>
      `${day} : ${stats.activity[index]} partie${
        stats.activity[index] > 1 ? 's' : ''
      }`,
  ).join(', ');

  return (
    <main className="screen matches-screen">
      <div className="screen__header">
        <PageIntro
          label="Le carnet"
          title="Parties"
          subtitle="Chaque table, chaque manche, chaque score."
        />

        <SegmentedTabs
          items={MATCH_VIEWS}
          value={view}
          onChange={setView}
          ariaLabel="Vues du carnet"
          variant="group"
          className="page-segmented"
          onPointerDown={viewSwipe.onPointerDown}
          onClickCapture={viewSwipe.onClickCapture}
        />
      </div>

      <div className="screen__body">
        {view === 'history' && (
        <>
          <SegmentedTabs
            items={HISTORY_MODES}
            value={historyMode}
            onChange={setHistoryMode}
            ariaLabel="Parties du carnet"
            idPrefix="history"
            className="history-segmented"
          />

          {historyMode === 'active' ? (
            <section
              id="history-active-panel"
              role="tabpanel"
              aria-labelledby="history-active-tab"
            >
              {resumableMatches.length === 0 ? (
                <EmptyState
                  suit="♠"
                  title="Aucune partie en cours"
                  text="Lancez une partie depuis la bibliothèque : elle apparaîtra ici jusqu’à la fin."
                />
              ) : (
                <ul className="history-list">
                  {resumableMatches.map(({ match, game }) => (
                    <li key={match.id}>
                      <article>
                        <GameSuitBadge
                          game={game}
                          className="history-suit"
                          accent
                          as="div"
                        />
                        <div>
                          <p className="eyebrow">
                            {MATCH_STATUS_LABELS[match.status]}
                          </p>
                          <h2>{game.name}</h2>
                          <p>
                            {match.participants.length} joueurs ·{' '}
                            {match.rounds.length === 0
                              ? 'aucune manche'
                              : formatRounds(match.rounds.length)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Reprendre ${game.name}`}
                          onClick={() => onResumeMatch(match.id)}
                        >
                          <Icon name="chevron-right" />
                        </button>
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section
              id="history-finished-panel"
              role="tabpanel"
              aria-labelledby="history-finished-tab"
            >
              <div className="history-filters">
                <button
                  type="button"
                  className="filter-tile"
                  aria-haspopup="dialog"
                  onClick={() => setHistoryFiltersOpen(true)}
                >
                  <Icon name="settings" size={16} />
                  Filtres
                </button>
              </div>

              {historyRows.length === 0 ? (
                <EmptyState
                  suit="♦"
                  title="Le carnet est encore vierge"
                  text="Votre première partie terminée apparaîtra ici, avec son classement."
                />
              ) : (
                <ul className="history-list">
                  {historyRows.map((row) => (
                    <li key={row.match.id}>
                      <article>
                        <GameSuitBadge
                          game={row.game}
                          className="history-suit"
                          accent
                          as="div"
                        />
                        <div>
                          <p className="eyebrow">
                            {formatShortDate(row.match.updated_at)}
                          </p>
                          <h2>{row.game.name}</h2>
                          <p>
                            {row.winnerName ?? 'Sans vainqueur'} ·{' '}
                            {row.winnerScore !== null
                              ? formatPoints(row.winnerScore)
                              : 'score indisponible'}{' '}
                            · {formatRounds(row.match.rounds.length)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Voir le résultat de ${row.game.name}`}
                          onClick={() => onOpenMatch(row.match.id)}
                        >
                          <Icon name="chevron-right" />
                        </button>
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      {view === 'stats' &&
        (history.length === 0 ? (
          <EmptyState
            suit="♣"
            title="Pas encore de statistiques"
            text="Terminez une partie pour voir apparaître les chiffres du carnet."
          />
        ) : (
          <div className="stats-grid">
            <article className="big-stat">
              <span>Parties jouées</span>
              <strong>{history.length}</strong>
              <p>consignées dans le carnet</p>
            </article>
            <article>
              <span>Manches</span>
              <strong>{stats.rounds}</strong>
            </article>
            <article>
              <span>Jeu favori</span>
              <strong className="stat-word">
                {stats.favoriteGame?.name ?? '—'}
              </strong>
              <p>
                {stats.favoriteGame
                  ? `${stats.favoriteGameCount} partie${
                      stats.favoriteGameCount > 1 ? 's' : ''
                    }`
                  : 'aucune partie'}
              </p>
            </article>
            <article className="wide-stat">
              <span>Plus de victoires</span>
              <strong className="stat-word">{championName ?? '—'}</strong>
              <p>
                {championName
                  ? `${stats.championWins} victoire${
                      stats.championWins > 1 ? 's' : ''
                    }`
                  : 'aucune partie'}
              </p>
            </article>
            <article className="chart-card">
              <span>Activité de la semaine</span>
              <div className="bars" aria-hidden="true">
                {stats.activity.map((count, index) => (
                  <i
                    key={WEEKDAYS[index]}
                    style={{
                      height: `${Math.round((count / stats.activityMax) * 100)}%`,
                    }}
                  />
                ))}
              </div>
              <div className="bar-labels" aria-hidden="true">
                {WEEKDAYS.map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              <p className="visually-hidden">Activité : {activitySummary}.</p>
            </article>
          </div>
        ))}

        {view === 'agenda' && (
          <PlaceholderPanel
            suit="♦"
            title="L’agenda se prépare"
            text="La planification des parties, les groupes et les événements nécessiteront un partage entre appareils. Cet espace est réservé à cette fonction."
          />
        )}
      </div>

      {historyFiltersOpen && (
        <BottomSheet
          eyebrow="Filtres de l’historique"
          title="Affiner les parties"
          onClose={() => setHistoryFiltersOpen(false)}
        >
          <div className="sheet-symbol" aria-hidden="true">
            ♣
          </div>
          <p className="sheet-copy">
            Les filtres par jeu, joueur ou période ne sont pas encore portés par
            le carnet. Cet onglet affiche pour l’instant toutes les parties
            terminées, de la plus récente à la plus ancienne.
          </p>
          <Button
            variant="secondary"
            onClick={() => setHistoryFiltersOpen(false)}
          >
            Fermer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}
