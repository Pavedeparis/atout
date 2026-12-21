import type { Match } from '../domain/entities';

/**
 * Destinations principales et écrans de la couche présentation.
 * La navigation reste un état local typé : les pages ne connaissent ni
 * routeur ni état global.
 */
export type MainTab = 'home' | 'library' | 'matches';

export type Screen =
  | { name: MainTab }
  | { name: 'game'; gameId: string }
  | {
      name: 'setup';
      gameId: string;
      /** Partie dont on reprend la table : même jeu, mêmes joueurs. */
      replayMatch?: Match;
    }
  | { name: 'match'; matchId: string }
  | { name: 'result'; matchId: string };

export function isMainTab(name: Screen['name']): name is MainTab {
  return name === 'home' || name === 'library' || name === 'matches';
}
