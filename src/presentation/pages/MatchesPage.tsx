import { useMemo, useState } from 'react';
import type { Match } from '../../domain/entities';
import { computeMatchState } from '../../domain/rules/scoringRules';
import {
  MATCH_STATUS_LABELS,
  formatRounds,
} from '../gameLabels';
import { formatShortDate } from '../gameVisuals';
import { useMatch } from '../hooks/useMatch';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { GameSuitBadge } from '../components/GameSuitBadge';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/PageIntro';
import { PlaceholderPanel } from '../components/PlaceholderPanel';
import { SegmentedTabs } from '../components/SegmentedTabs';

export interface MatchesPageProps {
  onOpenMatch: (matchId: string) => void;
  onResumeMatch: (matchId: string) => void;
}

type MatchesView = 'history' | 'stats' | 'agenda';
type HistoryMode = 'active' | 'finished';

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

interface FinishedMatchEntry {
  match: Match;
  winnerIds: string[];
  winnerNames: string[];
  winnerScore: number | null;
  scoreTrackLabel: string | null;
  date: string;
  dateLabel: string;
}

interface HistoryStats {
  rounds: number;
  favoriteGameName: string | null;
  favoriteGameCount: number;
  championName: string | null;
  championWins: number;
  activity: number[];
  activityMax: number;
}

function matchTimestamp(match: Match): number {
  return Date.parse(match.updatedAt ?? match.startedAt) || 0;
}

function sortByMostRecent(matches: readonly Match[]): Match[] {
  return [...matches].sort(
    (first, second) => matchTimestamp(second) - matchTimestamp(first),
  );
}

function matchDate(match: Match): string {
  return match.updatedAt ?? match.startedAt;
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }
  if (names.length === 2) {
    return `${names[0]} et ${names[1]}`;
  }
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
}

function formatFinishedMeta(entry: FinishedMatchEntry): string {
  const parts: string[] = [];

  if (entry.winnerNames.length > 0) {
    parts.push(joinNames(entry.winnerNames));
  } else {
    parts.push('Sans vainqueur');
  }

  if (entry.winnerScore !== null && entry.scoreTrackLabel !== null) {
    parts.push(`${entry.winnerScore} ${entry.scoreTrackLabel}`);
  }

  parts.push(formatRounds(entry.match.rounds.length));
  return parts.join(' · ');
}

function buildHistoryStats(
  entries: readonly FinishedMatchEntry[],
): HistoryStats {
  const gameCounts = new Map<string, { name: string; count: number }>();
  const wins = new Map<string, { name: string; count: number }>();
  const activity = [0, 0, 0, 0, 0, 0, 0];
  let rounds = 0;

  for (const entry of entries) {
    const { match } = entry;
    rounds += match.rounds.length;

    const currentGame = gameCounts.get(match.gameId);
    gameCounts.set(match.gameId, {
      name: currentGame?.name ?? match.gameSnapshot.name,
      count: (currentGame?.count ?? 0) + 1,
    });

    const playerNames = new Map(
      match.players.map((player) => [player.id, player.name]),
    );
    for (const winnerId of entry.winnerIds) {
      const current = wins.get(winnerId);
      wins.set(winnerId, {
        name:
          current?.name ??
          playerNames.get(winnerId) ??
          winnerId,
        count: (current?.count ?? 0) + 1,
      });
    }

    const date = new Date(entry.date);
    if (!Number.isNaN(date.getTime())) {
      const weekday = (date.getDay() + 6) % 7;
      activity[weekday] = (activity[weekday] ?? 0) + 1;
    }
  }

  let favoriteGame: { name: string; count: number } | null = null;
  for (const candidate of gameCounts.values()) {
    if (favoriteGame === null || candidate.count > favoriteGame.count) {
      favoriteGame = candidate;
    }
  }

  let champion: { name: string; count: number } | null = null;
  for (const candidate of wins.values()) {
    if (champion === null || candidate.count > champion.count) {
      champion = candidate;
    }
  }

  return {
    rounds,
    favoriteGameName: favoriteGame?.name ?? null,
    favoriteGameCount: favoriteGame?.count ?? 0,
    championName: champion?.name ?? null,
    championWins: champion?.count ?? 0,
    activity,
    activityMax: Math.max(...activity, 1),
  };
}

export function MatchesPage({
  onOpenMatch,
  onResumeMatch,
}: MatchesPageProps) {
  const { lists } = useMatch();
  const [view, setView] = useState<MatchesView>('history');
  const [historyMode, setHistoryMode] = useState<HistoryMode>('active');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeMatches = useMemo(
    () => sortByMostRecent([...lists.playing, ...lists.paused]),
    [lists.playing, lists.paused],
  );

  const finishedEntries = useMemo<FinishedMatchEntry[]>(
    () =>
      sortByMostRecent(lists.finished).map((match) => {
        const state = computeMatchState(match);
        const game = match.gameSnapshot;
        const playerNames = new Map(
          match.players.map((player) => [player.id, player.name]),
        );
        const winnerIds = state.ranking
          .filter((entry) => entry.position === 1)
          .map((entry) => entry.targetId);
        const winnerNames = winnerIds.map(
          (playerId) => playerNames.get(playerId) ?? playerId,
        );
        const firstTrack = game.tracks[0];
        const firstWinnerId = winnerIds[0];
        const winnerScore =
          firstTrack !== undefined && firstWinnerId !== undefined
            ? (state.totals[firstWinnerId]?.[firstTrack.id] ?? 0)
            : null;
        const date = matchDate(match);

        return {
          match,
          winnerIds,
          winnerNames,
          winnerScore,
          scoreTrackLabel:
            firstTrack?.label.toLocaleLowerCase('fr-FR') ?? null,
          date,
          dateLabel: formatShortDate(date),
        };
      }),
    [lists.finished],
  );

  const stats = useMemo(
    () => buildHistoryStats(finishedEntries),
    [finishedEntries],
  );

  const activitySummary = WEEKDAYS.map(
    (day, index) =>
      `${day} : ${stats.activity[index]} partie${
        (stats.activity[index] ?? 0) > 1 ? 's' : ''
      }`,
  ).join(', ');

  return (
    <main className="screen matches-screen">
      <div className="screen__header">
        <PageIntro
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

            <section
              id="history-active-panel"
              role="tabpanel"
              aria-labelledby="history-active-tab"
              hidden={historyMode !== 'active'}
            >
              {activeMatches.length === 0 ? (
                <EmptyState
                  suit="♠"
                  title="Aucune partie en cours"
                  text="Lancez une partie depuis la bibliothèque : elle apparaîtra ici jusqu’à la fin."
                />
              ) : (
                <ul className="history-list">
                  {activeMatches.map((match) => {
                    const game = match.gameSnapshot;

                    return (
                      <li key={match.id}>
                        <article>
                          <GameSuitBadge
                            game={game}
                            className="history-suit"
                            accent
                            as="div"
                          />
                          <div>
                            <p className="history-list__meta">
                              {MATCH_STATUS_LABELS[match.status]}
                            </p>
                            <h2>{game.name}</h2>
                            <p>
                              {match.players.length}{' '}
                              {match.players.length > 1
                                ? 'joueurs'
                                : 'joueur'}{' '}
                              ·{' '}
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
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              id="history-finished-panel"
              role="tabpanel"
              aria-labelledby="history-finished-tab"
              hidden={historyMode !== 'finished'}
            >
              <div className="history-filters">
                <button
                  type="button"
                  className="filter-tile"
                  aria-haspopup="dialog"
                  onClick={() => setFiltersOpen(true)}
                >
                  <Icon name="settings" size={16} />
                  Filtres
                </button>
              </div>

              {finishedEntries.length === 0 ? (
                <EmptyState
                  suit="♣"
                  title="Le carnet est encore vierge"
                  text="Votre première partie terminée apparaîtra ici, avec son classement."
                />
              ) : (
                <ul className="history-list">
                  {finishedEntries.map((entry) => {
                    const game = entry.match.gameSnapshot;

                    return (
                      <li key={entry.match.id}>
                        <article>
                          <GameSuitBadge
                            game={game}
                            className="history-suit"
                            accent
                            as="div"
                          />
                          <div>
                            <p className="history-list__meta">
                              {entry.dateLabel}
                            </p>
                            <h2>{game.name}</h2>
                            <p>{formatFinishedMeta(entry)}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Voir le résultat de ${game.name}`}
                            onClick={() => onOpenMatch(entry.match.id)}
                          >
                            <Icon name="chevron-right" />
                          </button>
                        </article>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}

        {view === 'stats' &&
          (finishedEntries.length === 0 ? (
            <EmptyState
              suit="♣"
              title="Pas encore de statistiques"
              text="Terminez une partie pour voir apparaître les chiffres du carnet."
            />
          ) : (
            <div className="stats-grid">
              <article className="big-stat">
                <span>Parties jouées</span>
                <strong>{finishedEntries.length}</strong>
                <p>
                  {finishedEntries.length > 1
                    ? 'consignées dans le carnet'
                    : 'consignée dans le carnet'}
                </p>
              </article>
              <article>
                <span>Manches</span>
                <strong>{stats.rounds}</strong>
              </article>
              <article>
                <span>Jeu favori</span>
                <strong className="stat-word">
                  {stats.favoriteGameName ?? '—'}
                </strong>
                <p>
                  {stats.favoriteGameName
                    ? `${stats.favoriteGameCount} partie${
                        stats.favoriteGameCount > 1 ? 's' : ''
                      }`
                    : 'aucune partie'}
                </p>
              </article>
              <article className="wide-stat">
                <span>Plus de victoires</span>
                <strong className="stat-word">
                  {stats.championName ?? '—'}
                </strong>
                <p>
                  {stats.championName
                    ? `${stats.championWins} victoire${
                        stats.championWins > 1 ? 's' : ''
                      }`
                    : 'aucun vainqueur désigné'}
                </p>
              </article>
              <article className="chart-card">
                <span>Activité de la semaine</span>
                <div className="bars" aria-hidden="true">
                  {stats.activity.map((count, index) => (
                    <i
                      key={WEEKDAYS[index]}
                      style={{
                        height: `${Math.round(
                          (count / stats.activityMax) * 100,
                        )}%`,
                      }}
                    />
                  ))}
                </div>
                <div className="bar-labels" aria-hidden="true">
                  {WEEKDAYS.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <p className="visually-hidden">
                  Activité : {activitySummary}.
                </p>
              </article>
            </div>
          ))}

        {view === 'agenda' && (
          <PlaceholderPanel
            suit="♣"
            title="L’agenda se prépare"
            text="La planification des parties, les groupes et les événements nécessiteront un partage entre appareils. Cet espace est réservé à cette fonction."
          />
        )}
      </div>

      {filtersOpen && (
        <BottomSheet
          title="Affiner les parties"
          onClose={() => setFiltersOpen(false)}
        >
          <div className="sheet-symbol" aria-hidden="true">
            ♣
          </div>
          <p className="sheet-copy">
            Les filtres par jeu, joueur ou période ne sont pas encore portés par
            le carnet. Cet onglet affiche pour l’instant toutes les parties
            terminées, de la plus récente à la plus ancienne.
          </p>
          <Button variant="secondary" onClick={() => setFiltersOpen(false)}>
            Fermer
          </Button>
        </BottomSheet>
      )}
    </main>
  );
}
