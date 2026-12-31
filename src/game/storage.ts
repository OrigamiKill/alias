import { buildCustomPack, makeId } from './packs';
import type { GameSettings, SetupState, TeamDraft, WordPack } from './types';
import {
  DEFAULT_SETTINGS,
  MAX_ROUND_DURATION,
  MAX_TEAMS,
  MIN_ROUND_DURATION,
  MIN_TEAMS,
  ROUNDS_COUNT_OPTIONS,
  TEAM_COLORS,
  createTeamColor,
} from './words';

const SETUP_KEY = 'alias:setup:v1';
const PACKS_KEY = 'alias:custom-packs:v1';

function getStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function createDefaultTeams(): TeamDraft[] {
  return Array.from({ length: MIN_TEAMS }, (_, index) => ({
    id: makeId('team'),
    name: `Команда ${index + 1}`,
    color: createTeamColor(index),
  }));
}

function sanitizeSettings(raw: unknown): GameSettings {
  const settings = isRecord(raw) ? raw : {};

  const duration = Math.round(Number(settings.roundDuration));
  const roundDuration = Number.isFinite(duration)
    ? Math.min(MAX_ROUND_DURATION, Math.max(MIN_ROUND_DURATION, duration))
    : DEFAULT_SETTINGS.roundDuration;

  const rounds = Number(settings.roundsCount);
  const roundsCount = ROUNDS_COUNT_OPTIONS.includes(rounds as (typeof ROUNDS_COUNT_OPTIONS)[number])
    ? rounds
    : DEFAULT_SETTINGS.roundsCount;

  const skipPenalty = settings.skipPenalty === 0 ? 0 : 1;
  const soundEnabled = typeof settings.soundEnabled === 'boolean' ? settings.soundEnabled : DEFAULT_SETTINGS.soundEnabled;
  const selectedPackIds =
    Array.isArray(settings.selectedPackIds) && settings.selectedPackIds.every((id) => typeof id === 'string')
      ? [...new Set(settings.selectedPackIds as string[])]
      : [...DEFAULT_SETTINGS.selectedPackIds];

  return { roundDuration, skipPenalty, roundsCount, soundEnabled, selectedPackIds };
}

function sanitizeTeams(raw: unknown): TeamDraft[] | null {
  if (!Array.isArray(raw) || raw.length < MIN_TEAMS || raw.length > MAX_TEAMS) return null;

  const usedIds = new Set<string>();
  const teams: TeamDraft[] = [];

  for (const [index, item] of raw.entries()) {
    if (!isRecord(item)) return null;
    let id = typeof item.id === 'string' && item.id ? item.id : makeId('team');
    if (usedIds.has(id)) id = makeId('team');
    usedIds.add(id);

    const name = typeof item.name === 'string' ? item.name.slice(0, 40) : '';
    const color =
      typeof item.color === 'string' && TEAM_COLORS.some((option) => option.value === item.color)
        ? item.color
        : createTeamColor(index);

    const assignedPackId = typeof item.assignedPackId === 'string' && item.assignedPackId ? item.assignedPackId : null;
    teams.push({ id, name, color, assignedPackId });
  }

  return teams;
}

export function loadSetup(): SetupState | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(SETUP_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;

    const teams = sanitizeTeams(parsed.teams);
    if (!teams) return null;

    return { teams, settings: sanitizeSettings(parsed.settings) };
  } catch {
    return null;
  }
}

export function saveSetup(setup: SetupState): void {
  getStorage()?.setItem(SETUP_KEY, JSON.stringify(setup));
}

export function loadCustomPacks(): WordPack[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(PACKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const packs: WordPack[] = [];
    const usedIds = new Set<string>();

    for (const item of parsed) {
      if (!isRecord(item)) continue;
      if (typeof item.name !== 'string' || !Array.isArray(item.words)) continue;
      const pack = buildCustomPack(
        item.name,
        typeof item.description === 'string' ? item.description : '',
        item.words,
      );
      if (!pack) continue;

      let id = typeof item.id === 'string' && item.id ? item.id : pack.id;
      if (usedIds.has(id)) id = makeId('custom');
      usedIds.add(id);
      packs.push({ ...pack, id });
    }

    return packs;
  } catch {
    return [];
  }
}

export function saveCustomPacks(packs: WordPack[]): void {
  getStorage()?.setItem(PACKS_KEY, JSON.stringify(packs));
}
