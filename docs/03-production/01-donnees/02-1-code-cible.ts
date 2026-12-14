// types.ts — Modèle de données universel pour un compteur de score
//
// Principe : le compteur n'est PAS un moteur de jeu. La mécanique se passe sur
// la table ; l'app enregistre seulement ce qu'une feuille de score noterait.
//
// Quatre niveaux :
//   1. Library    — la bibliothèque : facettes, tags et fiches de jeux
//   2. GameSheet  — la fiche d'un jeu (règles de comptage, 100 % données JSON)
//   3. Match    — une partie (joueurs, manches, saisies, événements)
//   4. computeState(match) / deriveTags(sheet) — fonctions pures (non inclu²)
//
// Rien de calculable n'est stocké : scores et tags dérivés sont recalculés.

export type ID = string;
export type NumOrParam = number | { param: ID }; // nb fixe ou la valeur d'un paramètre de la fiche

// ═════════════════════════════════════════════════════════════════════
// 1. BIBLIOTHÈQUE, FACETTES ET TAGS
// ═════════════════════════════════════════════════════════════════════

export interface Library {
  facets: Facet[];
  tags: Tag[];
  games: GameSheet[];
}

/** Une facette est une question de classement : « avec quel matériel ? ».
 *  Ses tags sont les réponses possibles. */
export interface Facet {
  id: ID;
  label: string;                   // "Matériel", "Mécanique", "Ambiance"…
  description?: string;
  /** true : un jeu peut avoir plusieurs tags de cette facette
   *  false : un seul (ex. la durée) */
  multiple: boolean;
  order: number;                   // ordre d'affichage des filtres
}

export interface Tag {
  id: ID;
  facetId: ID;
  label: string;
  description?: string;
  /** Hiérarchie optionnelle : "Plis à éviter" a pour parent "Plis".
   *  Un jeu tagué avec un enfant apparaît aussi dans le parent. */
  parentId?: ID;
  color?: string;
  icon?: string;
  /** Si présent, le tag est CALCULÉ à partir de la fiche par deriveTags()
   *  et ne peut pas être ajouté à la main dans tagIds. */
  derivation?: Derivation;
}

/** Règles qui permettent de déduire un tag de la structure d'une fiche. */
export type Derivation =
  | { kind: 'hasFieldPhase'; phase: FieldPhase }        // un champ "before" → paris
  | { kind: 'hasFieldKind'; fieldKind: Field['kind'] }  // un champ "cards"…
  | { kind: 'roundMode'; mode: RoundPlan['mode'] }      // live → en direct
  | { kind: 'participantsMode'; mode: Participants['mode'] }
  | { kind: 'rankingOrder'; order: 'asc' | 'desc' }     // asc → le plus bas gagne
  | { kind: 'allowsEvent'; event: EventKind };          // eliminated → élimination

// ═════════════════════════════════════════════════════════════════════
// 2. FICHE DE JEU
// ═════════════════════════════════════════════════════════════════════

export interface GameSheet {
  id: ID;
  name: string;
  description?: string;
  tagIds: ID[];                    // tags choisis à la main 

  participants: Participants;
  params: Param[];                 // réglages modifiables (score cible, paquet…)
  variants: Variant[];             // jeux de paramètres + surcharges nommés
  valueTables: ValueTable[];       // valeurs des cartes / pions / symboles

  roundPlan: RoundPlan;            // comment les manches s'enchaînent
  tracks: Track[];                 // les compteurs cumulés (points, vies…)
  fields: Field[];                 // concerne rules : ce qu'on saisit à chaque manche
  scoring: Scoring;                // saisies → mouvements des compteurs
  checks: Check[];                 // concerne rules : contraintes, vérifier que c'est cohérent
  allowedEvents: EventKind[];      // événements manuels proposés dans l'UI
  end: EndCondition[];             // concerne rules : fin auto (la fin manuelle est tjrs possible), savoir quand s'arrêter
  finalFields: Field[];            // saisies demandées à la fin d'une partie
  ranking: Ranking;                // comment on désigne le vainqueur

  catalogs: Catalog[];             // règles maison, contrats, rôles… (textes pour les joueurs)
}

// ─── Participants ────────────────────────────────────────────────────

export interface Participants { // aspect de règle 
  /** individual : chacun pour soi
   *  fixedTeams : équipes fixées en début de partie (Belote, Scopa à 4)
   *  roundTeams : équipes recomposées à chaque manche (Tarot à 5) */
  mode: 'individual' | 'fixedTeams' | 'roundTeams';
  min: number;
  max: number;
  teamSize?: number;
}

// ─── Paramètres et variantes ─────────────────────────────────────────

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

/** Une variante est lue par l'APP : elle change le calcul.
 *  (Les textes pour les joueurs vont dans les catalogues.) */
export interface Variant {
  id: ID;
  label: string;
  description?: string;
  params?: Record<ID, ParamValue>;
  overrides?: Partial<
    Pick<
      GameSheet,
      | 'roundPlan' | 'tracks' | 'fields' | 'scoring' | 'checks'
      | 'end' | 'finalFields' | 'ranking' | 'valueTables'
    >
  >;
}

/** Table de valeurs : nom de carte → points. Utilisée par les champs "cards". */
export interface ValueTable {
  id: ID;
  label: string;
  values: Record<string, number>;
}

// ─── Déroulé des manches ─────────────────────────────────────────────

export interface RoundPlan {
  /** live   : pas de manches, on ajuste les compteurs en direct (+1 / −1)
   *  rounds : la partie est découpée en manches saisies une par une
   *  Un jeu "en une manche" = rounds + fin après 1 manche. */
  mode: 'live' | 'rounds';
  /** Nombre de cartes distribuées à la manche n (formule, voir FORMULES). */
  cardsPerRound?: string;
  /** Qui distribue : rotation, le gagnant ou le perdant de la manche précédente. */
  dealer?: 'none' | 'rotate' | 'winner' | 'loser';
}

// ─── Compteurs ───────────────────────────────────────────────────────

export interface Track {
  id: ID;
  label: string;
  initial: NumOrParam;             // 0 pour des points, 20 pour des vies…
  min?: NumOrParam;
  max?: NumOrParam;
  /** Boutons rapides en mode live, ex. [-1, 1, -5, 5]. */
  liveButtons?: number[];
}

// ─── Champs de saisie ────────────────────────────────────────────────

/** player : une valeur par joueur (ou par équipe)
 *  round  : une seule valeur pour toute la manche */
export type FieldScope = 'player' | 'round';

/** before : saisi avant de jouer la manche (paris, annonces)
 *  after  : saisi à la fin de la manche (défaut) */
export type FieldPhase = 'before' | 'after';

interface FieldBase {
  id: ID;
  label: string;
  phase?: FieldPhase;
  optional?: boolean;
}

export type Field =
  /** Nombre libre : points, plis, cartes restantes, bonus… */
  | (FieldBase & { kind: 'number'; scope: FieldScope; min?: NumOrParam; max?: NumOrParam; default?: number })
  /** Case à cocher : « a dit Dutch »… */
  | (FieldBase & { kind: 'boolean'; scope: 'player' })
  /** Liste de cartes ; la valeur du champ = somme via la table de valeurs. */
  | (FieldBase & { kind: 'cards'; scope: 'player'; valueTable: ID })
  /** Un seul joueur/équipe désigné (ou personne si non requis) : bouton radio. */
  | (FieldBase & { kind: 'exclusive'; required: boolean })
  /** Classement de la manche : 1 = premier. labels donne des noms aux rangs. */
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
  | { kind: 'formula'; expr: string }
  | { kind: 'custom'; scorerId: ID };      // dernier recours : fonction en code

/*  FORMULES — variables disponibles (évaluées avec mathjs, jamais eval()) :
 *    me.<champ>       valeur du champ pour le joueur courant
 *    all.<champ>      somme du champ sur tous les joueurs de la manche
 *    min.<champ>      plus petite valeur du champ dans la manche
 *    max.<champ>      plus grande valeur du champ dans la manche
 *    won.<champ>      1 si le champ exclusive désigne le joueur courant, sinon 0
 *    track.<compteur> valeur actuelle du compteur du joueur
 *    param.<param>    valeur du paramètre
 *    round.n          numéro de la manche (1, 2, 3…)
 *    round.cards      nombre de cartes distribuées (via cardsPerRound)
 *    players          nombre de joueurs encore en jeu
 *  Fonctions utiles : abs(), mod(), min(), max(), cond ? a : b, ==, !=, and, or */

// ─── Contraintes ─────────────────────────────────────────────────────

export interface Check {
  id: ID;
  label: string;                   // message montré si la contrainte échoue
  expr: string;                    // formule qui doit être vraie
  phase: FieldPhase;
  severity: 'error' | 'warning';   // error bloque, warning avertit
}

// ─── Événements, fin, classement ─────────────────────────────────────

/** Événements saisis à la main pendant la partie. */
export type EventKind = 'eliminated' | 'returned' | 'catalog' | 'note';

export type EndCondition = // fin de partie automatique
  | { kind: 'roundCount'; n: NumOrParam | { perPlayer: number } }
  | { kind: 'trackThreshold'; track: ID; when: 'atLeast' | 'atMost'; value: NumOrParam; scope: 'any' | 'all';}        // dès qu'un joueur / quand tous ont franchi
  | { kind: 'lastStanding' };       // un seul joueur non éliminé (événements manuels)
  // pas de fin "manual" parce que si end est vide alors ça signifie que le jeu s'arrête quand ils le décident (fonctionnalité quand même possible dans l'UI)

export type Ranking =
  | { kind: 'track'; track: ID; order: 'desc' | 'asc'; tieBreak?: Ranking }
  | { kind: 'countExclusive'; field: ID; tieBreak?: Ranking }
  | { kind: 'countRank'; field: ID; rank: number; tieBreak?: Ranking }
  | { kind: 'lastStanding'; fallback?: Ranking }
  | { kind: 'finalField'; field: ID; order: 'desc' | 'asc' }
  | { kind: 'manual' };

// ─── Catalogues ──────────────────────────────────────────────────────

/** Liste d'éléments nommés propres au jeu, lue par les JOUEURS :
 *  règles maison, contrats, rôles, annonces… L'app ne les exécute pas. */
export interface Catalog {
  id: ID;
  label: string;
  /** Les joueurs peuvent-ils ajouter des entrées pendant une partie ? (Mao) */
  editableDuringGame: boolean;
  entries: CatalogEntry[];
}

export interface CatalogEntry {
  id: ID;
  label: string;
  text?: string;
  tagIds?: ID[];                   // mêmes tags que les jeux
  createdAt?: string;              // ISO 8601
}

// ═════════════════════════════════════════════════════════════════════
// 3. PARTIE
// ═════════════════════════════════════════════════════════════════════

export interface Player {
  id: ID;
  name: string;
  color?: string;
}

export interface Team {
  id: ID;
  name?: string;
  memberIds: ID[];
}

export interface Match {
  id: ID;
  sheetId: ID;
  /** Copie figée de la fiche au lancement. */
  sheetSnapshot: GameSheet;
  variantId?: ID;
  params: Record<ID, ParamValue>;
  players: Player[];
  teams?: Team[];
  rounds: Round[];
  adjustments: Adjustment[];       // mode live + corrections manuelles
  events: GameEvent[];
  finalEntries: Entry[];
  status: MatchStatus;
  startedAt: string;
  updatedAt?: string;
  endReason?: 'auto' | 'manual';
  rematchOf?: ID;                  // partie précédente si revanche, mais problème si la gamesheet a changé entre temps nan? possible de rejouer une partie si la gamesheet n'est plus actuelle du coup?, faudrait plutôt du coup gameID mais avec les mêmes joueurs ? 
}

export type MatchStatus = 'playing' | 'paused' | 'finished' | 'abandoned';

export interface Round {
  n: number;
  dealerId?: ID;
  cards?: number;
  teams?: Team[];                  // équipes de cette manche (roundTeams)
  entries: Entry[];                // entrées, anciens input
  startedAt?: string;
  endedAt?: string;
}

/** number → number, boolean → boolean, cards → string[], rank → number,
 *  exclusive → string | null (targetId absent), note → string */
export type FieldValue = number | boolean | string | string[] | null;

export interface Entry { // ancien RoundInput
  fieldId: ID;
  targetId?: ID;                   // joueur ou équipe ; absent pour scope "round"
  value: FieldValue;
}

export interface Adjustment {
  id: ID;
  at: string;
  round?: number;
  targetId: ID;
  track: ID;
  delta: number;
  reason?: string;
}

export type GameEvent = { id: ID; at: string; round?: number } & (
  | { kind: 'eliminated'; playerId: ID }
  | { kind: 'returned'; playerId: ID }
  | {
      kind: 'catalog';
      catalogId: ID;
      entryId: ID;
      action: 'added' | 'removed' | 'used';
      byPlayerId?: ID;
    }
  | { kind: 'note'; text: string }
);

// ═════════════════════════════════════════════════════════════════════
// 4. ÉTAT CALCULÉ (jamais stocké)
// ═════════════════════════════════════════════════════════════════════

export interface ComputedState {
  totals: Record<ID, Record<ID, number>>;     // joueur/équipe → compteur → valeur
  history: Record<ID, Record<ID, number[]>>;  // valeur après chaque manche
  eliminated: ID[];
  ranking: { targetId: ID; position: number }[];
  finished: boolean;
  checkFailures: { round: number; checkId: ID; severity: 'error' | 'warning' }[];
}
