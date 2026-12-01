/**
 * Modèles du domaine « Atout ».
 * Types purs décrivant les données métier sans logique ni dépendance externe.
 */

export type ScoringKind = 'winner' | 'hierarchy' | 'criteria' | 'points';
export type MatchStatus = 'in_progress' | 'paused' | 'finished' | 'abandoned';
export type CriterionAttribution = 'most' | 'each' | 'per_unit';
export type CriterionTiePolicy = 'none' | 'shared';
export type WinningDirection = 'highest' | 'lowest';
export type GameSource = 'builtin' | 'custom';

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
  | { type: 'by_player_count'; ranges: RoundRange[] };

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
  criteria?: Criterion[];
}

export interface Participant {
  player_id: string;
  seat: number;
}

export interface Match {
  id: string;
  game_id: string;
  status: MatchStatus;
  started_at: string;
  updated_at: string;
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
