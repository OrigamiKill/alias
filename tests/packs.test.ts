import { describe, expect, it } from 'vitest';
import {
  buildCustomPack,
  parsePacksImport,
  parsePacksImportText,
  serializePacks,
  serializeWordsForEditor,
} from '../src/game/packs';

describe('custom packs', () => {
  it('builds a pack from newline-separated words and removes duplicates', () => {
    const pack = buildCustomPack('  Корпоратив  ', 'Для офиса', 'Космонавт\nПельмени\n\nкосмонавт\n  Титаник  ');

    expect(pack).not.toBeNull();
    expect(pack?.name).toBe('Корпоратив');
    expect(pack?.description).toBe('Для офиса');
    expect(pack?.words).toEqual([{ word: 'Космонавт' }, { word: 'Пельмени' }, { word: 'Титаник' }]);
    expect(pack?.builtin).toBe(false);
    expect(pack?.id).toMatch(/^custom-/);
  });

  it('parses optional description and example from the line format', () => {
    const pack = buildCustomPack(
      'Термины',
      '',
      'Гравитация | Сила притяжения тел | Яблоко падает благодаря гравитации.\nСкорость | | Автомобиль набрал скорость.',
    );

    expect(pack?.words).toEqual([
      {
        word: 'Гравитация',
        description: 'Сила притяжения тел',
        example: 'Яблоко падает благодаря гравитации.',
      },
      {
        word: 'Скорость',
        example: 'Автомобиль набрал скорость.',
      },
    ]);
    expect(serializeWordsForEditor(pack?.words ?? [])).toBe(
      'Гравитация | Сила притяжения тел | Яблоко падает благодаря гравитации.\nСкорость |  | Автомобиль набрал скорость.',
    );
  });

  it('prefers a detailed entry when the same word appears twice', () => {
    const pack = buildCustomPack('Набор', '', [
      'Слово',
      { word: 'слово', description: 'Описание', example: 'Пример.' },
    ]);

    expect(pack?.words).toEqual([{ word: 'слово', description: 'Описание', example: 'Пример.' }]);
  });

  it('rejects packs without a name or words', () => {
    expect(buildCustomPack('', '', 'Слово')).toBeNull();
    expect(buildCustomPack('Набор', '', '  \n  ')).toBeNull();
  });

  it('imports an array of packs and reports bad entries', () => {
    const result = parsePacksImport([
      { name: 'Импорт', description: 'Из файла', words: ['Один', 'Два'] },
      { name: 'Без слов', words: [] },
      'не объект',
    ]);

    expect(result.packs).toHaveLength(1);
    expect(result.packs[0]?.name).toBe('Импорт');
    expect(result.packs[0]?.words.map((entry) => entry.word)).toEqual(['Один', 'Два']);
    expect(result.errors).toHaveLength(2);
  });

  it('accepts an object with a packs field and string words', () => {
    const result = parsePacksImport({
      packs: [{ name: 'Строки', words: 'Первый\nВторой\nПервый' }],
    });

    expect(result.errors).toEqual([]);
    expect(result.packs[0]?.words.map((entry) => entry.word)).toEqual(['Первый', 'Второй']);
  });

  it('imports word objects with optional details', () => {
    const result = parsePacksImport({
      packs: [
        {
          name: 'Термины',
          words: [
            'Обычное слово',
            {
              word: 'Гравитация',
              description: 'Сила притяжения',
              example: 'Яблоко падает благодаря гравитации.',
            },
          ],
        },
      ],
    });

    expect(result.errors).toEqual([]);
    expect(result.packs[0]?.words).toEqual([
      { word: 'Обычное слово' },
      {
        word: 'Гравитация',
        description: 'Сила притяжения',
        example: 'Яблоко падает благодаря гравитации.',
      },
    ]);
  });

  it('returns a readable error for invalid JSON', () => {
    const result = parsePacksImportText('{oops');
    expect(result.packs).toEqual([]);
    expect(result.errors[0]).toContain('JSON');
  });

  it('serializes custom packs without internal ids and can be imported back', () => {
    const pack = buildCustomPack('Набор', 'Описание', [
      'Слово',
      { word: 'Термин', description: 'Что это', example: 'Пример употребления.' },
    ]);
    const json = serializePacks(pack ? [pack] : []);
    const parsed = JSON.parse(json) as Array<Record<string, unknown>>;

    expect(parsed[0]).toEqual({
      name: 'Набор',
      description: 'Описание',
      words: ['Слово', { word: 'Термин', description: 'Что это', example: 'Пример употребления.' }],
    });
    expect(parsed[0]).not.toHaveProperty('id');

    const imported = parsePacksImport(parsed);
    expect(imported.packs[0]?.words.map((entry) => entry.word)).toEqual(['Слово', 'Термин']);
    expect(imported.packs[0]?.words[1]).toEqual({
      word: 'Термин',
      description: 'Что это',
      example: 'Пример употребления.',
    });
  });
});
