/**
 * Modèles du domaine « Atout ».
 * Types purs décrivant les données métier sans logique ni dépendance externe.
 */

export type ScoringKind = 'winner' | 'hierarchy' | 'criteria' | 'points';
export type MatchStatus = 'in_progress' | 'paused' | 'finished' | 'abandoned';
export type CriterionAttribution = 'most' | 'each' | 'per_unit';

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
  match_id: string;
  position: number;
  input: RoundInput | JsonObject | JsonValue | null;
}

export interface Criterion {
  id: string;
  game_id: string;
  label: string;
  points: number;
  attribution: CriterionAttribution | null;
}

export interface Game {
  id: string;
  source: string | null;
  name: string;
  players_min: number;
  players_max: number;
  rules: JsonObject | JsonValue | null;
  scoring_kind: ScoringKind | null;
  winner: string | null;
  target_score: number | null;
  initial_lives: number | null;
  criteria?: Criterion[];
}

export interface Participant {
  match_id: string;
  player_id: string;
  seat: number | null;
}

export interface Match {
  id: string;
  game_id: string;
  scoring: JsonObject | JsonValue | null;
  status: MatchStatus | null;
  started_at: string | Date | null;
  updated_at: string | Date | null;
  participants?: Participant[];
  rounds?: Round[];
}

export interface Standing {
  player_id: string;
  score: number;
  rank: number;
  tied?: boolean;
}

export interface Result {
  match_id: string;
  standings: Standing[] | JsonObject | JsonValue | null;
}

export interface Player {
  id: string;
  name: string;
}