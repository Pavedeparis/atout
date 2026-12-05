/**
 * Modèles du domaine « Atout ».
 * Types purs décrivant les données métier sans logique ni dépendance externe.
 */

export type ScoringKind = 'winner' | 'hierarchy' | 'criteria' | 'points';
export type MatchStatus = 'in_progress' | 'paused' | 'finished' | 'abandoned';
export type CriterionAttribution = 'most' | 'each' | 'per_unit';
/**
 * Politique d'égalité pour une attribution `most`.
 * - `none` : aucun point n'est accordé ;
 * - `shared` : chaque ex æquo reçoit tous les points du critère ;
 * - `split` : les points sont répartis à parts égales entre les ex æquo
 *   (arrondi au centième).
 */
export type CriterionTiePolicy = 'none' | 'shared' | 'split';
export type WinningDirection = 'highest' | 'lowest';
export type GameSource = 'builtin' | 'custom';
export type EndCondition =
  | 'rounds'
  | 'target_score'
  | 'last_active_player'
  | 'manual';
export type RankingMode = 'score' | 'elimination';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

export type JsonObject = { [key: string]: JsonValue };

/**
 * Formats de saisie d'une manche selon le mode de comptage du jeu.
 */
export type PointsRoundInput = Record<string, number>;
export type HierarchyRoundInput = Record<string, number>;
export type CriteriaRoundInput = Record<string, Record<string, number | boolean>>;

export interface WinnerRoundInput {
  winner_id: string;
}

export type RoundInput =
  | PointsRoundInput
  | HierarchyRoundInput
  | CriteriaRoundInput
  | WinnerRoundInput;

export interface Round {
  position: number;
  input: RoundInput | null;
}

export interface Criterion {
  id: string;
  label: string;
  points: number;
  attribution: CriterionAttribution;
  /** Politique d'égalité pour l'attribution `most`. Par défaut : `none`. */
  tie_policy?: CriterionTiePolicy;
}

export interface RoundRange {
  min: number;
  max: number;
  rounds: number;
}

export type RoundLimit =
  | { type: 'fixed'; rounds: number }
  | { type: 'per_player'; rounds: number }
  | { type: 'by_player_count'; ranges: RoundRange[] }
  /** Le nombre de manches est choisi au lancement de la partie. */
  | { type: 'chosen'; min?: number; max?: number };

/**
 * Configuration générique d'un jeu.
 * Les clés connues sont typées ; les clés descriptives restent libres.
 */
export interface GameRules {
  round_limit?: RoundLimit;
  [key: string]: JsonValue | RoundLimit | undefined;
}

export interface Game {
  id: string;
  source: GameSource;
  name: string;
  players_min: number;
  players_max: number;
  rules: GameRules | null;
  scoring_kind: ScoringKind;
  winning_direction: WinningDirection;
  target_score: number | null;
  end_condition: EndCondition;
  ranking_mode: RankingMode;
  criteria?: Criterion[];
}

export interface Participant {
  player_id: string;
  seat: number;
  /** `false` quand le joueur n'a plus de cartes (ou est sorti du jeu). */
  active: boolean;
  /** Ordre d'élimination, utile pour le classement des jeux par élimination. */
  elimination_order: number | null;
}

export interface Match {
  id: string;
  game_id: string;
  /**
   * Copie des règles du jeu au moment de la création de la partie.
   * Elle garantit qu'une partie reste jouable et interprétable même si le
   * catalogue change ou si le jeu disparaît. Optionnelle pour rester
   * compatible avec les parties déjà enregistrées.
   */
  game_snapshot?: Game;
  status: MatchStatus;
  started_at: string;
  updated_at: string;
  /** Nombre de manches choisi au lancement, ou `null` pour une fin manuelle. */
  planned_rounds: number | null;
  participants: Participant[];
  rounds: Round[];
}

export interface Standing {
  player_id: string;
  score: number;
  rank: number;
  tied: boolean;
  is_winner: boolean;
}

export interface Player {
  id: string;
  name: string;
}
