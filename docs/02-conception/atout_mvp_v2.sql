CREATE TABLE game_sheet (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    participants_json TEXT NOT NULL,
    params_json TEXT NOT NULL,
    round_plan_json TEXT NOT NULL,
    tracks_json TEXT NOT NULL,
    fields_json TEXT NOT NULL,
    scoring_json TEXT NOT NULL,
    checks_json TEXT NOT NULL,
    end_json TEXT NOT NULL,
    final_fields_json TEXT NOT NULL,
    ranking_json TEXT NOT NULL
);

CREATE TABLE player (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL
);

CREATE TABLE match (
    id VARCHAR(100) PRIMARY KEY,
    sheet_id VARCHAR(100) NOT NULL,
    sheet_snapshot_json TEXT NOT NULL,
    params_json TEXT NOT NULL,
    final_entries_json TEXT NOT NULL,
    status VARCHAR(32) NOT NULL CHECK (status IN ('playing', 'paused', 'finished', 'abandoned')),
    started_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP,
    end_reason VARCHAR(16) CHECK (end_reason IN ('auto', 'manual')),
    FOREIGN KEY (sheet_id) REFERENCES game_sheet(id) ON DELETE RESTRICT,
);

CREATE TABLE match_player (
    match_id VARCHAR(100) NOT NULL,
    player_id VARCHAR(100) NOT NULL,
    PRIMARY KEY (match_id, player_id),
    FOREIGN KEY (match_id) REFERENCES match_session(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE CASCADE
);

CREATE TABLE round (
    id VARCHAR(100) PRIMARY KEY,
    match_id VARCHAR(100) NOT NULL,
    n INTEGER NOT NULL CHECK (n > 0),
    dealer_id VARCHAR(100),
    cards INTEGER CHECK (cards IS NULL OR cards >= 0),
    started_at TIMESTAMP,
    ended_at TIMESTAMP,
    UNIQUE (match_id, n),
    FOREIGN KEY (match_id) REFERENCES match_session(id) ON DELETE CASCADE,
    FOREIGN KEY (dealer_id) REFERENCES player(id) ON DELETE SET NULL
);

CREATE TABLE entry (
    id INTEGER PRIMARY KEY,
    round_id VARCHAR(100) NOT NULL,
    field_id VARCHAR(100) NOT NULL,
    target_id VARCHAR(100),
    value_json TEXT,
    FOREIGN KEY (round_id) REFERENCES round(id) ON DELETE CASCADE,
    FOREIGN KEY (target_id) REFERENCES player(id) ON DELETE SET NULL
);

CREATE TABLE game_event (
    id VARCHAR(100) PRIMARY KEY,
    match_id VARCHAR(100) NOT NULL,
    at TIMESTAMP NOT NULL,
    round_n INTEGER,
    kind VARCHAR(32) NOT NULL CHECK (kind IN ('eliminated', 'returned', 'note')),
    player_id VARCHAR(100),
    note_text TEXT,
    FOREIGN KEY (match_id) REFERENCES match_session(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE SET NULL
);
