import type { GameSettings, GameState, Team, TeamDraft, TurnResult, WordEntry, WordPack } from './types';
import { collectWords } from './words';

export type Rng = () => number;

export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = copy[i];
    copy[i] = copy[j] as T;
    copy[j] = current as T;
  }
  return copy;
}

type CreateGameInput = {
  teams: TeamDraft[];
  settings: GameSettings;
  packs: WordPack[];
};

export function createGame({ teams, settings, packs }: CreateGameInput, rng: Rng = Math.random): GameState {
  const packById = new Map(packs.map((pack) => [pack.id, pack]));
  const selectedPacks = packs.filter((pack) => settings.selectedPackIds.includes(pack.id));

  const gameTeams: Team[] = teams.map((team) => ({
    id: team.id,
    name: team.name.trim() || 'Команда',
    color: team.color,
    score: 0,
    assignedPackId: team.assignedPackId ?? null,
  }));

  const teamPools: Record<string, WordEntry[]> = {};
  const teamDecks: Record<string, WordEntry[]> = {};

  for (const team of gameTeams) {
    const sourcePacks = team.assignedPackId
      ? [packById.get(team.assignedPackId)].filter((pack): pack is WordPack => Boolean(pack))
      : selectedPacks;
    const pool = collectWords(sourcePacks);

    if (pool.length === 0) {
      throw new Error(
        team.assignedPackId
          ? `Для команды «${team.name}» не найден словарь`
          : `Не выбрано ни одного слова для команды «${team.name}»`,
      );
    }

    teamPools[team.id] = pool;
    teamDecks[team.id] = shuffle(pool, rng);
  }

  return {
    teams: gameTeams,
    settings: { ...settings, selectedPackIds: [...settings.selectedPackIds] },
    teamPools,
    teamDecks,
    currentWord: null,
    turnIndex: 0,
    totalTurns: settings.roundsCount * gameTeams.length,
    currentTeamIndex: 0,
    roundNumber: 1,
    phase: 'ready',
    turnResults: [],
    winnerIds: [],
  };
}

export function createRematch(game: GameState, rng: Rng = Math.random): GameState {
  const teams: Team[] = game.teams.map((team) => ({ ...team, score: 0 }));
  const teamPools: Record<string, WordEntry[]> = {};
  const teamDecks: Record<string, WordEntry[]> = {};

  for (const team of teams) {
    const pool = [...(game.teamPools[team.id] ?? [])];
    teamPools[team.id] = pool;
    teamDecks[team.id] = shuffle(pool, rng);
  }

  return {
    teams,
    settings: { ...game.settings, selectedPackIds: [...game.settings.selectedPackIds] },
    teamPools,
    teamDecks,
    currentWord: null,
    turnIndex: 0,
    totalTurns: game.settings.roundsCount * teams.length,
    currentTeamIndex: 0,
    roundNumber: 1,
    phase: 'ready',
    turnResults: [],
    winnerIds: [],
  };
}

function drawNextWord(
  allWords: WordEntry[],
  deck: WordEntry[],
  previousWord: WordEntry | null,
  rng: Rng,
): { word: WordEntry; deck: WordEntry[] } {
  let pool = deck;
  if (pool.length === 0) {
    pool = shuffle(allWords, rng);
    if (pool.length > 1 && previousWord && pool[0]?.word === previousWord.word) {
      const swapIndex = pool.findIndex((entry, index) => index > 0 && entry.word !== previousWord.word);
      if (swapIndex > 0) {
        const first = pool[0] as WordEntry;
        pool[0] = pool[swapIndex] as WordEntry;
        pool[swapIndex] = first;
      }
    }
  }

  const [word, ...rest] = pool;
  return { word: word ?? { word: '' }, deck: rest };
}

export function getCurrentTeam(game: GameState): Team {
  return game.teams[game.currentTeamIndex] as Team;
}

export function getTurnScore(results: TurnResult[], skipPenalty: number): number {
  return results.reduce((score, item) => {
    if (item.result === 'guessed') return score + 1;
    return score - skipPenalty;
  }, 0);
}

export function getGuessedCount(results: TurnResult[]): number {
  return results.filter((item) => item.result === 'guessed').length;
}

export function getSkippedCount(results: TurnResult[]): number {
  return results.filter((item) => item.result === 'skipped').length;
}

export function startTurn(game: GameState, rng: Rng = Math.random): GameState {
  if (game.phase !== 'ready') return game;

  const team = getCurrentTeam(game);
  const { word, deck } = drawNextWord(
    game.teamPools[team.id] ?? [],
    game.teamDecks[team.id] ?? [],
    null,
    rng,
  );

  return {
    ...game,
    teamDecks: { ...game.teamDecks, [team.id]: deck },
    currentWord: word,
    phase: 'playing',
    turnResults: [],
  };
}

export function guessCurrent(game: GameState, rng: Rng = Math.random): GameState {
  if (game.phase !== 'playing' || !game.currentWord) return game;

  const currentWord = game.currentWord;
  const team = getCurrentTeam(game);
  const next = drawNextWord(
    game.teamPools[team.id] ?? [],
    game.teamDecks[team.id] ?? [],
    currentWord,
    rng,
  );

  return {
    ...game,
    teams: game.teams.map((item, index) =>
      index === game.currentTeamIndex ? { ...item, score: item.score + 1 } : item,
    ),
    turnResults: [...game.turnResults, { word: currentWord, result: 'guessed' }],
    currentWord: next.word,
    teamDecks: { ...game.teamDecks, [team.id]: next.deck },
  };
}

export function skipCurrent(game: GameState, rng: Rng = Math.random): GameState {
  if (game.phase !== 'playing' || !game.currentWord) return game;

  const currentWord = game.currentWord;
  const team = getCurrentTeam(game);
  const next = drawNextWord(
    game.teamPools[team.id] ?? [],
    game.teamDecks[team.id] ?? [],
    currentWord,
    rng,
  );
  const penalty = game.settings.skipPenalty;

  return {
    ...game,
    teams: game.teams.map((item, index) =>
      index === game.currentTeamIndex ? { ...item, score: item.score - penalty } : item,
    ),
    turnResults: [...game.turnResults, { word: currentWord, result: 'skipped' }],
    currentWord: next.word,
    teamDecks: { ...game.teamDecks, [team.id]: next.deck },
  };
}

export function finishTurn(game: GameState): GameState {
  if (game.phase !== 'playing') return game;

  return {
    ...game,
    phase: 'summary',
    currentWord: null,
  };
}

export function computeWinnerIds(teams: Team[]): string[] {
  if (teams.length === 0) return [];
  const bestScore = Math.max(...teams.map((team) => team.score));
  return teams.filter((team) => team.score === bestScore).map((team) => team.id);
}

export function advanceAfterSummary(game: GameState): GameState {
  if (game.phase !== 'summary') return game;

  const nextIndex = game.turnIndex + 1;
  if (nextIndex >= game.totalTurns) {
    return {
      ...game,
      phase: 'gameover',
      winnerIds: computeWinnerIds(game.teams),
    };
  }

  return {
    ...game,
    turnIndex: nextIndex,
    currentTeamIndex: nextIndex % game.teams.length,
    roundNumber: Math.floor(nextIndex / game.teams.length) + 1,
    phase: 'ready',
    turnResults: [],
    currentWord: null,
  };
}
