import type { WordEntry, WordPack } from './types';
import { createWordEntry, dedupeWordEntries, normalizeWordEntry } from './words';

export function makeId(prefix = 'id'): string {
  const randomPart =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`;
}

/**
 * Text-editor format: one word per line.
 * Optional fields are separated by "|": `Слово | Что это | Пример употребления`.
 */
export function parseWordLines(text: string): WordEntry[] {
  const entries: WordEntry[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const parts = line.split('|');
    const word = parts[0] ?? '';
    const description = parts.length > 1 ? (parts[1] ?? '') : '';
    const example = parts.length > 2 ? parts.slice(2).join('|') : '';
    const entry = createWordEntry(word, description, example);
    if (entry) entries.push(entry);
  }

  return dedupeWordEntries(entries);
}

export function formatWordEntryForEditor(entry: WordEntry): string {
  if (!entry.description && !entry.example) return entry.word;
  if (!entry.example) return `${entry.word} | ${entry.description ?? ''}`;
  return `${entry.word} | ${entry.description ?? ''} | ${entry.example}`;
}

export function serializeWordsForEditor(words: WordEntry[]): string {
  return words.map(formatWordEntryForEditor).join('\n');
}

export function buildCustomPack(name: string, description: string, words: string | unknown[]): WordPack | null {
  const cleanName = name.trim().slice(0, 60);
  const cleanDescription = description.trim().slice(0, 140);

  const entries: WordEntry[] =
    typeof words === 'string'
      ? parseWordLines(words)
      : dedupeWordEntries(
          (Array.isArray(words) ? words : [])
            .map(normalizeWordEntry)
            .filter((entry): entry is WordEntry => entry !== null),
        );

  const wordList = entries.slice(0, 1000);
  if (!cleanName || wordList.length === 0) return null;

  return {
    id: makeId('custom'),
    name: cleanName,
    description: cleanDescription,
    words: wordList,
    builtin: false,
  };
}

export type ImportResult = {
  packs: WordPack[];
  errors: string[];
};

export function parsePacksImport(raw: unknown): ImportResult {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && 'packs' in raw && Array.isArray((raw as { packs?: unknown }).packs)
      ? (raw as { packs: unknown[] }).packs
      : null;

  if (!list) {
    return { packs: [], errors: ['Ожидается массив наборов или объект с полем "packs".'] };
  }

  const packs: WordPack[] = [];
  const errors: string[] = [];

  list.forEach((item, index) => {
    const label = `Набор №${index + 1}`;
    if (!item || typeof item !== 'object') {
      errors.push(`${label}: не объект.`);
      return;
    }

    const candidate = item as { name?: unknown; description?: unknown; words?: unknown };
    if (typeof candidate.name !== 'string' || !candidate.name.trim()) {
      errors.push(`${label}: нужно непустое название (name).`);
      return;
    }

    const rawWords =
      typeof candidate.words === 'string' || Array.isArray(candidate.words) ? candidate.words : [];

    const description = typeof candidate.description === 'string' ? candidate.description : '';
    const pack = buildCustomPack(candidate.name, description, rawWords);

    if (!pack) {
      errors.push(`${label}: нет ни одного слова (words).`);
      return;
    }

    packs.push(pack);
  });

  return { packs, errors };
}

export function parsePacksImportText(text: string): ImportResult {
  try {
    return parsePacksImport(JSON.parse(text) as unknown);
  } catch {
    return { packs: [], errors: ['Файл не похож на корректный JSON.'] };
  }
}

function wordForExport(entry: WordEntry): string | Record<string, string> {
  if (!entry.description && !entry.example) return entry.word;
  return {
    word: entry.word,
    ...(entry.description ? { description: entry.description } : {}),
    ...(entry.example ? { example: entry.example } : {}),
  };
}

export function serializePacks(packs: WordPack[]): string {
  return JSON.stringify(
    packs.map((pack) => ({
      name: pack.name,
      description: pack.description,
      words: pack.words.map(wordForExport),
    })),
    null,
    2,
  );
}
