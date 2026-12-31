import { describe, expect, it } from 'vitest';
import {
  advanceAfterSummary,
  computeWinnerIds,
  createGame,
  createRematch,
  finishTurn,
  getCurrentTeam,
  getTurnScore,
  guessCurrent,
  skipCurrent,
  startTurn,
} from '../src/game/engine';
import type { GameSettings, TeamDraft, WordPack } from '../src/game/types';

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const teams: TeamDraft[] = [
  { id: 'a', name: 'Альфа', color: '#ff5d5d' },
  { id: 'b', name: 'Бета', color: '#16b8a6' },
];

const settings: GameSettings = {
  roundDuration: 60,
  skipPenalty: 1,
  roundsCount: 2,
  soundEnabled: false,
  selectedPackIds: ['pack'],
};

const pack: WordPack = {
  id: 'pack',
  name: 'Набор',
  description: '',
  words: ['Солнце', 'Дождь', 'Кофе', 'Телефон'].map((word) => ({ word })),
};

function newGame(overrides: Partial<GameSettings> = {}, rng = seededRng(42)) {
  return createGame({ teams, settings: { ...settings, ...overrides }, packs: [pack] }, rng);
}

describe('game engine', () => {
  it('creates an empty scoreboard and the correct number of turns', () => {
    const game = newGame();

    expect(game.phase).toBe('ready');
    expect(game.totalTurns).toBe(4);
    expect(game.teams.map((team) => team.score)).toEqual([0, 0]);
    expect(new Set(Object.values(game.teamPools).flat().map((entry) => entry.word))).toEqual(
      new Set(pack.words.map((entry) => entry.word)),
    );
    expect(getCurrentTeam(game).id).toBe('a');
  });

  it('throws when there are no words to play with', () => {
    expect(() =>
      createGame(
        {
          teams,
          settings,
          packs: [{ id: 'empty', name: 'Пусто', description: '', words: [] }],
        },
        seededRng(1),
      ),
    ).toThrow();
  });

  it('scores guessed and skipped words during a turn', () => {
    const rng = seededRng(7);
    let game = newGame({}, rng);
    game = startTurn(game, rng);
    expect(game.phase).toBe('playing');
    expect(game.currentWord?.word).toBeTruthy();

    const firstWord = game.currentWord;
    game = guessCurrent(game, rng);
    expect(game.teams[0].score).toBe(1);
    expect(game.turnResults[0]).toEqual({ word: firstWord, result: 'guessed' });

    const secondWord = game.currentWord;
    game = skipCurrent(game, rng);
    expect(game.teams[0].score).toBe(0);
    expect(game.turnResults[1]).toEqual({ word: secondWord, result: 'skipped' });

    game = finishTurn(game);
    expect(game.phase).toBe('summary');
    expect(game.currentWord).toBeNull();
    expect(getTurnScore(game.turnResults, 1)).toBe(0);
  });

  it('supports skipping without a penalty', () => {
    const rng = seededRng(9);
    let game = newGame({ skipPenalty: 0 }, rng);
    game = startTurn(game, rng);
    game = skipCurrent(game, rng);

    expect(game.teams[0].score).toBe(0);
    expect(getTurnScore(game.turnResults, 0)).toBe(0);
  });

  it('rotates teams and rounds, then picks winners', () => {
    const rng = seededRng(11);
    let game = newGame({ roundsCount: 1 }, rng);

    // Team A: 1 point
    game = startTurn(game, rng);
    game = guessCurrent(game, rng);
    game = finishTurn(game);
    game = advanceAfterSummary(game);
    expect(game.roundNumber).toBe(1);
    expect(getCurrentTeam(game).id).toBe('b');

    // Team B: -1 point
    game = startTurn(game, rng);
    game = skipCurrent(game, rng);
    game = finishTurn(game);
    game = advanceAfterSummary(game);

    expect(game.phase).toBe('gameover');
    expect(game.winnerIds).toEqual(['a']);
    expect(game.teams.map((team) => team.score)).toEqual([1, -1]);
  });

  it('detects ties', () => {
    expect(
      computeWinnerIds([
        { id: 'a', name: 'A', color: '#000', score: 2 },
        { id: 'b', name: 'B', color: '#000', score: 2 },
        { id: 'c', name: 'C', color: '#000', score: 1 },
      ]),
    ).toEqual(['a', 'b']);
  });

  it('does not repeat the previous word when the deck refills', () => {
    const rng = seededRng(3);
    const tinyPack: WordPack = {
      id: 'tiny',
      name: 'Мини',
      description: '',
      words: ['Один', 'Два'].map((word) => ({ word })),
    };
    let game = createGame(
      { teams, settings: { ...settings, roundsCount: 1, selectedPackIds: ['tiny'] }, packs: [tinyPack] },
      rng,
    );
    game = startTurn(game, rng);
    const seen: string[] = [];

    for (let index = 0; index < 10; index += 1) {
      seen.push(game.currentWord?.word ?? '');
      game = guessCurrent(game, rng);
    }

    for (let index = 1; index < seen.length; index += 1) {
      expect(seen[index]).not.toBe(seen[index - 1]);
    }
  });

  it('creates a rematch with reset scores but the same teams and words', () => {
    const rng = seededRng(13);
    let game = newGame({}, rng);
    game = startTurn(game, rng);
    game = guessCurrent(game, rng);

    const rematch = createRematch(game, rng);
    expect(rematch.phase).toBe('ready');
    expect(rematch.teams.map((team) => team.score)).toEqual([0, 0]);
    expect(rematch.teams.map((team) => team.name)).toEqual(['Альфа', 'Бета']);
    expect(new Set(Object.values(rematch.teamPools).flat().map((entry) => entry.word))).toEqual(
      new Set(pack.words.map((entry) => entry.word)),
    );
  });

  it('uses a team-specific dictionary only for the assigned team', () => {
    const rng = seededRng(23);
    const otherPack: WordPack = {
      id: 'other',
      name: 'Другой',
      description: '',
      words: ['Кот', 'Пёс', 'Птица'].map((word) => ({ word })),
    };
    const assignedTeams: TeamDraft[] = [
      { ...teams[0], assignedPackId: 'other' },
      { ...teams[1], assignedPackId: null },
    ];
    let game = createGame(
      { teams: assignedTeams, settings: { ...settings, selectedPackIds: ['pack'], roundsCount: 1 }, packs: [pack, otherPack] },
      rng,
    );

    expect(game.teamPools.a?.map((entry) => entry.word)).toEqual(['Кот', 'Пёс', 'Птица']);
    expect(game.teamPools.b?.map((entry) => entry.word)).toEqual(['Солнце', 'Дождь', 'Кофе', 'Телефон']);

    game = startTurn(game, rng);
    const teamAWords = new Set(otherPack.words.map((entry) => entry.word));
    for (let index = 0; index < 6; index += 1) {
      expect(teamAWords.has(game.currentWord?.word ?? '')).toBe(true);
      game = guessCurrent(game, rng);
    }
    game = finishTurn(game);
    game = advanceAfterSummary(game);

    game = startTurn(game, rng);
    const selectedWords = new Set(pack.words.map((entry) => entry.word));
    expect(selectedWords.has(game.currentWord?.word ?? '')).toBe(true);
  });

  it('throws when an assigned team has no words', () => {
    expect(() =>
      createGame(
        {
          teams: [{ ...teams[0], assignedPackId: 'missing' }, teams[1]],
          settings,
          packs: [pack],
        },
        seededRng(29),
      ),
    ).toThrow();
  });

  it('keeps optional description and example through the turn flow', () => {
    const rng = seededRng(17);
    const detailedPack: WordPack = {
      id: 'detailed',
      name: 'С деталями',
      description: '',
      words: [
        {
          word: 'Гравитация',
          description: 'Сила притяжения тел друг к другу',
          example: 'Яблоко падает на землю благодаря гравитации.',
        },
      ],
    };
    let game = createGame(
      { teams, settings: { ...settings, roundsCount: 1, selectedPackIds: ['detailed'] }, packs: [detailedPack] },
      rng,
    );
    game = startTurn(game, rng);

    expect(game.currentWord).toEqual(detailedPack.words[0]);
    game = guessCurrent(game, rng);
    expect(game.turnResults[0]?.word).toEqual(detailedPack.words[0]);
  });

  it('ignores actions that do not match the current phase', () => {
    const rng = seededRng(5);
    const ready = newGame({}, rng);
    expect(guessCurrent(ready)).toBe(ready);
    expect(skipCurrent(ready)).toBe(ready);
    expect(finishTurn(ready)).toBe(ready);
    expect(advanceAfterSummary(ready)).toBe(ready);

    const playing = startTurn(ready, rng);
    expect(startTurn(playing)).toBe(playing);
  });
});
