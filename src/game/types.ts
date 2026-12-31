export type TeamColor = {
  id: string;
  value: string;
  soft: string;
};

export type Team = {
  id: string;
  name: string;
  color: string;
  score: number;
  assignedPackId?: string | null;
};

export type TeamDraft = {
  id: string;
  name: string;
  color: string;
  assignedPackId?: string | null;
};

export type WordEntry = {
  word: string;
  description?: string;
  example?: string;
};

export type WordPack = {
  id: string;
  name: string;
  description: string;
  words: WordEntry[];
  builtin?: boolean;
};

export type GameSettings = {
  roundDuration: number;
  skipPenalty: 0 | 1;
  roundsCount: number;
  soundEnabled: boolean;
  selectedPackIds: string[];
};

export type TurnResult = {
  word: WordEntry;
  result: 'guessed' | 'skipped';
};

export type GamePhase = 'ready' | 'playing' | 'summary' | 'gameover';

export type GameState = {
  teams: Team[];
  settings: GameSettings;
  teamPools: Record<string, WordEntry[]>;
  teamDecks: Record<string, WordEntry[]>;
  currentWord: WordEntry | null;
  turnIndex: number;
  totalTurns: number;
  currentTeamIndex: number;
  roundNumber: number;
  phase: GamePhase;
  turnResults: TurnResult[];
  winnerIds: string[];
};

export type SetupState = {
  teams: TeamDraft[];
  settings: GameSettings;
};

export type View = 'setup' | 'ready' | 'playing' | 'summary' | 'gameover';
