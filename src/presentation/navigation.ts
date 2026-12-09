import type { Match } from '../domain/entities';

/**
 * Destinations principales et écrans de la couche présentation.
 * La navigation reste un état local typé : les pages ne connaissent ni
 * routeur ni état global.
 */
export type MainTab = 'home' | 'library' | 'matches' | 'profile';

export type Screen =
  | { name: MainTab }
  | { name: 'discovery' }
  | { name: 'detail'; gameId: string }
  | {
      name: 'setup';
      gameId: string;
      /** Partie terminée dont on reprend la table (même joueurs, même jeu). */
      replayMatch?: Match;
    }
  | { name: 'match'; matchId: string }
  | { name: 'result'; matchId: string }
  | { name: 'settings' }
  | { name: 'friends' }
  | { name: 'favorites' }
  | { name: 'glossary' };

export function isMainTab(name: Screen['name']): name is MainTab {
  return (
    name === 'home' ||
    name === 'library' ||
    name === 'matches' ||
    name === 'profile'
  );
}
