export type ID = string;
export type NumOrParam = number | { param: ID }; // nb fixe ou la valeur d'un paramètre de la fiche

// ─── Fiche de jeu ────────────────────────────────────────────────────

/** Texte libre d'une règle rédigée : chaîne, booléen, liste ou sous-section. */
export type RuleText = string | boolean | RuleText[] | { [key: string]: RuleText };

export interface Game {
  id: ID;
  name: string;
  description?: string;
  rules?: Record<string, RuleText>; // règles rédigées pour la table (documentaire, jamais lues par le moteur)

  participants: Participants;
  params: Param[];                 // réglages modifiables (score cible, paquet…)

  roundPlan: RoundPlan;            // comment les manches s'enchaînent
  tracks: Track[];                 // les compteurs cumulés (points, vies…)
  fields: Field[];                 // concerne rules : ce qu'on saisit à chaque manche
  scoring: Scoring;                // saisies → mouvements des compteurs

  end: EndCondition[];             // concerne rules : fin auto (la fin manuelle est tjrs possible), savoir quand s'arrêter
  finalFields: Field[];            // saisies demandées à la fin d'une partie
  ranking: Ranking;                // comment on désigne le vainqueur
}

// ─── Participants ────────────────────────────────────────────────────

export interface Participants { // aspect de règle 
  mode: 'individual';
  min: number;
  max: number;
}

// ─── Paramètres  ─────────────────────────────────────────

export type Param =
  | { kind: 'number'; id: ID; label: string; default: number; min?: number; max?: number }
  | { kind: 'boolean'; id: ID; label: string; default: boolean }
  | {
      kind: 'choice';
      id: ID;
      label: string;
      default: string;
      options: { value: string; label: string }[];
    };

export type ParamValue = number | string | boolean;

// ─── Déroulé des manches ─────────────────────────────────────────────

export interface RoundPlan {
  /** live   : pas de manches, on ajuste les compteurs en direct (+1 / −1)
   *  rounds : la partie est découpée en manches saisies une par une
   *  Un jeu "en une manche" = rounds + fin après 1 manche. */
  mode: 'rounds';
  cardsPerRound?: string; // Nombre de cartes distribuées à la manche n
  dealer?: 'none' | 'rotate' | 'winner' | 'loser'; // Qui distribue : rotation, le gagnant ou le perdant de la manche précédente
}

// ─── Compteurs ───────────────────────────────────────────────────────

export interface Track {
  id: ID;
  label: string;
  initial: NumOrParam;             // 0 pour des points, 20 pour des vies…
  min?: NumOrParam;
  max?: NumOrParam;
  //liveButtons?: number[]; // Boutons rapides en mode live, ex. [-1, 1, -5, 5]
}

// ─── Champs de saisie ────────────────────────────────────────────────

/** kind = type de réponse attendue 
 * player : une valeur par joueur (ou par équipe)
 * round  : une seule valeur pour toute la manche */
export type FieldScope = 'player' | 'round';

/** phase = moment où on demande l'input 
 * before : saisi avant de jouer la manche (paris, annonces)
 * after  : saisi à la fin de la manche (défaut) */
export type FieldPhase = 'before' | 'after';

/** Base de l'input */
interface FieldBase {
  id: ID;
  label: string;
  phase?: FieldPhase;
  optional?: boolean; // facultatif (défaut false) : saisie absente tolérée ; pour exclusive, null autorisé
}

export type Field =
  /** Nombre libre : points, plis, cartes restantes, bonus… (min absent = 0) */
  | (FieldBase & { kind: 'number'; scope: FieldScope; min?: NumOrParam; max?: NumOrParam; default?: number })
  /** Case à cocher : « a dit Dutch »… */
  | (FieldBase & { kind: 'boolean'; scope: 'player' })
  /** Un seul joueur/équipe désigné (ou personne si optional) : bouton radio. targetId absent, value = id ou null. */
  | (FieldBase & { kind: 'exclusive' })
  /** Classement de la manche : 1 = premier. labels donne des noms aux rangs.
   *  allowTies (défaut false) : classement de compétition.
   *  false → rangs 1..N exactement ; true → si le rang r apparaît c fois, le rang suivant vaut r + c. */
  | (FieldBase & { kind: 'rank'; labels?: string[]; allowTies?: boolean })
  /** Texte libre : filet de sécurité pour tout ce qui n'est pas prévu. */
  | (FieldBase & { kind: 'note'; scope: FieldScope });

// ─── Calcul du score ─────────────────────────────────────────────────

export type Scoring =
  | { kind: 'none' }                       // on garde juste les saisies
  | { kind: 'rules'; rules: ScoreRule[] }; // chaque règle fait bouger un compteur

export interface ScoreRule {
  track: ID;
  op: 'add' | 'set';
  from: ScoreSource;
}

export type ScoreSource =
  | { kind: 'field'; field: ID; multiplier?: number }
  | { kind: 'rankTable'; field: ID; points: NumOrParam[] }
  | { kind: 'exclusiveBonus'; field: ID; points: NumOrParam }
  | { kind: 'maxField'; field: ID }        // +1 au seul joueur ayant le maximum du champ number
  | { kind: 'booleanBonus'; field: ID };   // +1 au seul joueur à true sur le champ boolean

// ─── Fin ─────────────────────────────────────

export type EndCondition = // fin de partie automatique
  | { kind: 'roundCount'; n: NumOrParam | { perPlayer: number } }
  | { kind: 'trackThreshold'; track: ID; when: 'atLeast' | 'atMost'; value: NumOrParam; scope: 'any' | 'all';}        // dès qu'un joueur / quand tous ont franchi
  | { kind: 'lastStanding' };       // un seul joueur non éliminé (événements manuels)
  // pas de fin "manual" parce que si end est vide alors ça signifie que le jeu s'arrête quand ils le décident (fonctionnalité quand même possible dans l'UI)

// ─── Classement ─────────────────────────────────────

export type Ranking =
  | { kind: 'track'; track: ID; order: 'desc' | 'asc'; tieBreak?: Ranking } // compteur (plus grand ou plus petit qui est en tête)
  | { kind: 'countExclusive'; field: ID; tieBreak?: Ranking } // nb victoires de manche
  | { kind: 'countRank'; field: ID; rank: number; tieBreak?: Ranking } // nb de fois rang obtenu
  | { kind: 'lastStanding'; fallback?: Ranking } // fallback si la partie a été arrêtée autrement
  | { kind: 'finalField'; field: ID; order: 'desc' | 'asc' }
  | { kind: 'manual' };


// ═════════════════════════════════════════════════════════════════════
// 3. PARTIE
// ═════════════════════════════════════════════════════════════════════

// ─── Joueur ─────────────────────────────────────

export interface Player {
  id: ID;
  name: string;
}

// ─── Partie ─────────────────────────────────────

export interface Match {
  id: ID;
  schemaVersion: number;           // version du schéma persisté
  gameId: ID;
  gameSnapshot: Game;              // copie figée de la fiche au lancement
  params: Record<ID, ParamValue>;
  players: Player[];
  rounds: Round[];
  events: GameEvent[];
  finalEntries: Entry[];
  status: MatchStatus;
  startedAt: string;
  updatedAt?: string;
  endReason?: 'auto' | 'manual';
}

export type MatchStatus = 'playing' | 'paused' | 'finished' | 'abandoned';

// ─── Tour ─────────────────────────────────────

export interface Round {
  n: number;
  dealerId?: ID;
  cards?: number;
  entries: Entry[];                // entrées, anciens input
  startedAt?: string;
  endedAt?: string;
}

/** number → number, boolean → boolean, rank → number,
 *  exclusive → string | null (id joueur, targetId absent), note → string */
export type FieldValue = number | boolean | string | string[] | null;

export interface Entry { // ancien RoundInput
  fieldId: ID;
  targetId?: ID;                   // joueur ou équipe ; absent pour scope "round"
  value: FieldValue;
}

export type GameEvent = { id: ID; at: string; round?: number } & (
  | { kind: 'eliminated'; playerId: ID }
  | { kind: 'returned'; playerId: ID }
  | { kind: 'note'; text: string }
);

// ─── Etat calculé et jamais stocké ─────────────────────────────────────

export interface ComputedState {
  totals: Record<ID, Record<ID, number>>;     // joueur/équipe → compteur → valeur
  history: Record<ID, Record<ID, number[]>>;  // valeur après chaque manche
  eliminated: ID[];                           // ordre des événements (ré-élimination en fin)
  ranking: { targetId: ID; position: number }[];
}