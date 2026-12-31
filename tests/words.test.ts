import { describe, expect, it } from 'vitest';
import { BUILTIN_PACKS, collectWords } from '../src/game/words';

describe('built-in word packs', () => {
  it('keeps the original plain packs free of description/example details', () => {
    const plainIds = ['basic', 'food', 'movies', 'animals', 'tech', 'travel', 'sport', 'professions'];

    for (const pack of BUILTIN_PACKS.filter((item) => plainIds.includes(item.id))) {
      expect(pack.words.length).toBeGreaterThanOrEqual(28);
      expect(pack.words.every((entry) => !entry.description && !entry.example)).toBe(true);
    }
  });

  it('includes the two detailed slang packs', () => {
    const alpha = BUILTIN_PACKS.find((pack) => pack.id === 'alpha-slang');
    const oldSchool = BUILTIN_PACKS.find((pack) => pack.id === 'old-school');

    expect(alpha?.name).toBe('Альфа-сленг');
    expect(alpha?.words).toHaveLength(43);
    expect(alpha?.words.every((entry) => Boolean(entry.description))).toBe(true);
    expect(alpha?.words.filter((entry) => Boolean(entry.example)).length).toBeGreaterThan(15);

    expect(oldSchool?.name).toBe('Старая школа');
    expect(oldSchool?.words).toHaveLength(38);
    expect(oldSchool?.words.every((entry) => Boolean(entry.description))).toBe(true);
    expect(oldSchool?.words.some((entry) => entry.example === 'Весь кайф обломать.')).toBe(true);
  });

  it('has no duplicate words inside a pack or in the combined selection', () => {
    for (const pack of BUILTIN_PACKS) {
      const keys = pack.words.map((entry) => entry.word.toLocaleLowerCase('ru-RU'));
      expect(new Set(keys).size).toBe(keys.length);
    }

    const keys = collectWords(BUILTIN_PACKS).map((entry) => entry.word.toLocaleLowerCase('ru-RU'));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
