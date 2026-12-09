/**
 * Modèles du domaine « Atout ».
 * Ces types qui décrivent les données métier
 */

export type ScoringKind = 'winner' | 'hierarchy' | 'criteria' | 'points'
export type MatchStatus = 'in_progress' | 'paused' | 'finished' | 'abandoned'
export type CriterionAttribution = 'most' | 'each' | 'per_unit'

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

export type JsonObject = { [key: string]: JsonValue };

export interface Round {
  match_id: string;
  position: number;
  input: JsonObject | JsonValue | null;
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
}

export interface Match {
  id: string;
  game_id: string;
  scoring: JsonObject | JsonValue | null;
  status: MatchStatus | null;
  started_at: string | Date | null;
  updated_at: string | Date | null;
}

export interface Result {
  match_id: string;
  standings: JsonObject | JsonValue | null;
}

export interface Participant {
  match_id: string;
  player_id: string;
  seat: number | null;
}

export interface Player {
  id: string;
  name: string;
}