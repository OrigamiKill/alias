import '@fontsource/comfortaa/cyrillic-500.css';
import '@fontsource/comfortaa/latin-500.css';
import '@fontsource/comfortaa/cyrillic-600.css';
import '@fontsource/comfortaa/latin-600.css';
import '@fontsource/comfortaa/cyrillic-700.css';
import '@fontsource/comfortaa/latin-700.css';
import '@fontsource/nunito/cyrillic-400.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/cyrillic-600.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/cyrillic-700.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/cyrillic-800.css';
import '@fontsource/nunito/latin-800.css';
import './styles/main.css';

import {
  advanceAfterSummary,
  createGame,
  createRematch,
  finishTurn,
  guessCurrent,
  skipCurrent,
  startTurn,
} from './game/engine';
import { buildCustomPack, makeId, parsePacksImportText, serializePacks } from './game/packs';
import { createDefaultTeams, loadCustomPacks, loadSetup, saveCustomPacks, saveSetup } from './game/storage';
import type { SetupState, WordPack } from './game/types';
import {
  BUILTIN_PACKS,
  DEFAULT_SETTINGS,
  MAX_ROUND_DURATION,
  MAX_TEAMS,
  MIN_ROUND_DURATION,
  MIN_TEAMS,
  ROUNDS_COUNT_OPTIONS,
  ROUND_DURATION_OPTIONS,
  createTeamColor,
} from './game/words';
import { playSound } from './ui/sound';
import type { AppState } from './ui/state';
import { TIMER_CIRCUMFERENCE, renderApp } from './ui/templates';

const root = document.getElementById('app');
if (!(root instanceof HTMLElement)) {
  throw new Error('Не найден контейнер #app');
}
const app = root;

function buildInitialSetup(): SetupState {
  const saved = loadSetup();
  if (saved) return saved;
  return {
    teams: createDefaultTeams(),
    settings: { ...DEFAULT_SETTINGS, selectedPackIds: [...DEFAULT_SETTINGS.selectedPackIds] },
  };
}

const customPacks = loadCustomPacks();
const setup = buildInitialSetup();
const knownPacks = new Map([...BUILTIN_PACKS, ...customPacks].map((pack) => [pack.id, pack]));
setup.settings.selectedPackIds = setup.settings.selectedPackIds.filter(
  (id) => (knownPacks.get(id)?.words.length ?? 0) > 0,
);
for (const team of setup.teams) {
  if (team.assignedPackId && (knownPacks.get(team.assignedPackId)?.words.length ?? 0) === 0) {
    team.assignedPackId = null;
  }
}
if (setup.settings.selectedPackIds.length === 0 && setup.teams.some((team) => !team.assignedPackId)) {
  setup.settings.selectedPackIds = ['basic'];
}

const state: AppState = {
  view: 'setup',
  setup,
  customPacks,
  game: null,
  timeLeftMs: 0,
  modal: null,
  packEditor: null,
  packMessage: null,
};

let timerId: number | null = null;
let timerDeadline = 0;
let lastTickSecond = -1;

function allPacks(): WordPack[] {
  return [...BUILTIN_PACKS, ...state.customPacks];
}

function persistSetup(): void {
  saveSetup(state.setup);
}

function persistCustomPacks(): void {
  saveCustomPacks(state.customPacks);
}

function focusSoon(selector: string): void {
  requestAnimationFrame(() => {
    app.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  });
}

function updateTimerUI(): void {
  const game = state.game;
  if (!game || state.view !== 'playing') return;

  const durationMs = Math.max(1, game.settings.roundDuration * 1000);
  const remaining = Math.max(0, state.timeLeftMs);
  const progress = Math.min(1, Math.max(0, remaining / durationMs));
  const seconds = Math.max(0, Math.ceil(remaining / 1000));

  const ring = app.querySelector<SVGCircleElement>('[data-timer-ring]');
  if (ring) {
    ring.style.strokeDashoffset = (TIMER_CIRCUMFERENCE * (1 - progress)).toFixed(2);
  }

  const secondsEl = app.querySelector<HTMLElement>('[data-timer-seconds]');
  if (secondsEl) secondsEl.textContent = String(seconds);

  const timerEl = app.querySelector<HTMLElement>('[data-timer]');
  if (timerEl) timerEl.classList.toggle('timer--low', seconds <= 10);
}

function render(): void {
  app.innerHTML = renderApp(state, allPacks());

  if (state.modal) {
    app.querySelectorAll('.topbar, main.screen').forEach((element) => element.setAttribute('inert', ''));
  }

  if (state.view === 'playing') updateTimerUI();
}

function stopTimer(): void {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function startTimer(): void {
  stopTimer();
  const game = state.game;
  if (!game) return;

  const durationMs = game.settings.roundDuration * 1000;
  state.timeLeftMs = durationMs;
  timerDeadline = performance.now() + durationMs;
  lastTickSecond = Math.ceil(durationMs / 1000);
  updateTimerUI();
  timerId = window.setInterval(onTimerTick, 100);
}

function onTimerTick(): void {
  const game = state.game;
  if (!game || state.view !== 'playing') {
    stopTimer();
    return;
  }

  const remaining = Math.max(0, timerDeadline - performance.now());
  state.timeLeftMs = remaining;
  updateTimerUI();

  const wholeSeconds = Math.ceil(remaining / 1000);
  if (wholeSeconds !== lastTickSecond) {
    lastTickSecond = wholeSeconds;
    if (wholeSeconds > 0 && wholeSeconds <= 5) {
      playSound('tick', game.settings.soundEnabled);
    }
  }

  if (remaining <= 0) {
    stopTimer();
    playSound('end', game.settings.soundEnabled);
    state.game = finishTurn(game);
    state.view = 'summary';
    render();
    focusSoon('[data-action="next-turn"]');
  }
}

function startGame(): void {
  if (state.setup.teams.length < MIN_TEAMS) return;

  try {
    state.game = createGame({
      teams: state.setup.teams,
      settings: state.setup.settings,
      packs: allPacks(),
    });
  } catch {
    render();
    return;
  }

  stopTimer();
  state.view = 'ready';
  state.timeLeftMs = 0;
  render();
  focusSoon('[data-action="start-turn"]');
}

function beginTurn(): void {
  const game = state.game;
  if (!game || game.phase !== 'ready') return;

  state.game = startTurn(game);
  state.view = 'playing';
  state.timeLeftMs = state.game.settings.roundDuration * 1000;
  render();
  startTimer();
  playSound('start', state.game.settings.soundEnabled);
}

function handleGuess(): void {
  const game = state.game;
  if (!game || game.phase !== 'playing' || state.view !== 'playing') return;

  state.game = guessCurrent(game);
  playSound('correct', game.settings.soundEnabled);
  render();
}

function handleSkip(): void {
  const game = state.game;
  if (!game || game.phase !== 'playing' || state.view !== 'playing') return;

  state.game = skipCurrent(game);
  playSound('skip', game.settings.soundEnabled);
  render();
}

function nextTurn(): void {
  const game = state.game;
  if (!game || game.phase !== 'summary') return;

  state.game = advanceAfterSummary(game);
  if (state.game.phase === 'gameover') {
    state.view = 'gameover';
    playSound('end', state.game.settings.soundEnabled);
    render();
  } else {
    state.view = 'ready';
    render();
    focusSoon('[data-action="start-turn"]');
  }
}

function backToSetup(): void {
  stopTimer();
  state.game = null;
  state.view = 'setup';
  state.timeLeftMs = 0;
  state.modal = null;
  state.packEditor = null;
  state.packMessage = null;
  render();
}

function rematch(): void {
  const game = state.game;
  if (!game) return;

  stopTimer();
  state.game = createRematch(game);
  state.view = 'ready';
  state.timeLeftMs = 0;
  render();
  focusSoon('[data-action="start-turn"]');
}

function addTeam(): void {
  if (state.setup.teams.length >= MAX_TEAMS) return;
  const index = state.setup.teams.length;
  state.setup.teams.push({
    id: makeId('team'),
    name: `Команда ${index + 1}`,
    color: createTeamColor(index),
    assignedPackId: null,
  });
  persistSetup();
  render();
}

function removeTeam(id: string): void {
  if (state.setup.teams.length <= MIN_TEAMS) return;
  state.setup.teams = state.setup.teams.filter((team) => team.id !== id);
  persistSetup();
  render();
}

function toggleSound(): void {
  state.setup.settings.soundEnabled = !state.setup.settings.soundEnabled;
  persistSetup();
  render();
}

function updatePackMessage(): void {
  const element = app.querySelector<HTMLElement>('[data-pack-message]');
  const message = state.packMessage;
  if (!element) return;
  element.textContent = message?.text ?? '';
  element.className = `form-message ${message ? `form-message--${message.tone}` : ''}`;
}

function openPacksModal(): void {
  state.modal = 'packs';
  state.packEditor = null;
  state.packMessage = null;
  render();
  focusSoon('.modal [data-action="close-modal"]');
}

function closePacksModal(): void {
  state.modal = null;
  state.packEditor = null;
  state.packMessage = null;
  render();
}

function openPackEditor(packId: string | null): void {
  state.packEditor = { packId };
  state.packMessage = null;
  render();
  focusSoon('[data-pack-name]');
}

function cancelPackEditor(): void {
  state.packEditor = null;
  state.packMessage = null;
  render();
}

function savePack(): void {
  const nameInput = app.querySelector<HTMLInputElement>('[data-pack-name]');
  const descriptionInput = app.querySelector<HTMLInputElement>('[data-pack-description]');
  const wordsInput = app.querySelector<HTMLTextAreaElement>('[data-pack-words]');
  const built = buildCustomPack(nameInput?.value ?? '', descriptionInput?.value ?? '', wordsInput?.value ?? '');

  if (!built) {
    state.packMessage = { text: 'Укажите название и хотя бы одно слово.', tone: 'error' };
    updatePackMessage();
    return;
  }

  const editingId = state.packEditor?.packId ?? null;
  if (editingId) {
    const index = state.customPacks.findIndex((pack) => pack.id === editingId);
    if (index === -1) {
      state.packMessage = { text: 'Набор не найден — возможно, он уже удалён.', tone: 'error' };
      updatePackMessage();
      return;
    }
    state.customPacks[index] = { ...built, id: editingId, builtin: false };
  } else {
    state.customPacks.push(built);
    if (!state.setup.settings.selectedPackIds.includes(built.id)) {
      state.setup.settings.selectedPackIds.push(built.id);
    }
  }

  persistCustomPacks();
  persistSetup();
  state.packEditor = null;
  state.packMessage = {
    text: editingId ? 'Набор обновлён.' : 'Набор создан и добавлен в игру.',
    tone: 'success',
  };
  render();
}

function deletePack(id: string): void {
  const pack = state.customPacks.find((item) => item.id === id);
  if (!pack) return;
  if (!window.confirm(`Удалить набор «${pack.name}»? Это действие нельзя отменить.`)) return;

  state.customPacks = state.customPacks.filter((item) => item.id !== id);
  state.setup.settings.selectedPackIds = state.setup.settings.selectedPackIds.filter((packId) => packId !== id);
  state.setup.teams = state.setup.teams.map((team) =>
    team.assignedPackId === id ? { ...team, assignedPackId: null } : team,
  );
  persistCustomPacks();
  persistSetup();
  if (state.packEditor?.packId === id) state.packEditor = null;
  state.packMessage = { text: `Набор «${pack.name}» удалён.`, tone: 'info' };
  render();
}

async function importPacksFile(file: File): Promise<void> {
  try {
    const text = await file.text();
    const result = parsePacksImportText(text);

    if (result.packs.length === 0) {
      state.packMessage = {
        text: result.errors[0] ?? 'В файле не найдено ни одного набора.',
        tone: 'error',
      };
      updatePackMessage();
      return;
    }

    for (const pack of result.packs) {
      state.customPacks.push(pack);
      if (!state.setup.settings.selectedPackIds.includes(pack.id)) {
        state.setup.settings.selectedPackIds.push(pack.id);
      }
    }
    persistCustomPacks();
    persistSetup();

    const skipped = result.errors.length ? ` Пропущено наборов: ${result.errors.length}.` : '';
    state.packMessage = {
      text: `Импортировано наборов: ${result.packs.length}.${skipped}`,
      tone: result.errors.length ? 'info' : 'success',
    };
    render();
  } catch {
    state.packMessage = { text: 'Не удалось прочитать файл. Попробуйте ещё раз.', tone: 'error' };
    updatePackMessage();
  }
}

function exportPacks(): void {
  if (state.customPacks.length === 0) return;

  const blob = new Blob([serializePacks(state.customPacks)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'alias-word-packs.json';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

app.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const trigger = target.closest<HTMLElement>('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;

  if (
    action === 'close-modal' &&
    trigger.classList.contains('modal-backdrop') &&
    event.target !== trigger
  ) {
    return;
  }

  switch (action) {
    case 'add-team':
      addTeam();
      break;
    case 'remove-team':
      if (trigger.dataset.id) removeTeam(trigger.dataset.id);
      break;
    case 'toggle-sound':
      toggleSound();
      break;
    case 'start-game':
      startGame();
      break;
    case 'open-packs':
      openPacksModal();
      break;
    case 'close-modal':
      closePacksModal();
      break;
    case 'new-pack':
      openPackEditor(null);
      break;
    case 'edit-pack':
      if (trigger.dataset.id) openPackEditor(trigger.dataset.id);
      break;
    case 'delete-pack':
      if (trigger.dataset.id) deletePack(trigger.dataset.id);
      break;
    case 'save-pack':
      savePack();
      break;
    case 'cancel-pack':
      cancelPackEditor();
      break;
    case 'import-packs':
      app.querySelector<HTMLInputElement>('[data-import-input]')?.click();
      break;
    case 'export-packs':
      exportPacks();
      break;
    case 'start-turn':
      beginTurn();
      break;
    case 'guess':
      handleGuess();
      break;
    case 'skip':
      handleSkip();
      break;
    case 'next-turn':
      nextTurn();
      break;
    case 'rematch':
      rematch();
      break;
    case 'back-to-setup':
      backToSetup();
      break;
  }
});

app.addEventListener('input', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;

  if (target.dataset.durationCustom !== undefined) {
    const value = Math.round(Number(target.value));
    if (
      Number.isFinite(value) &&
      value >= MIN_ROUND_DURATION &&
      value <= MAX_ROUND_DURATION
    ) {
      state.setup.settings.roundDuration = value;
      persistSetup();
    }
    return;
  }

  const teamId = target.dataset.teamName;
  if (!teamId) return;

  const team = state.setup.teams.find((item) => item.id === teamId);
  if (!team) return;
  team.name = target.value.slice(0, 40);
  persistSetup();
});

app.addEventListener('change', (event) => {
  const target = event.target;

  if (target instanceof HTMLSelectElement) {
    const teamId = target.dataset.teamPack;
    if (teamId) {
      const team = state.setup.teams.find((item) => item.id === teamId);
      if (!team) return;
      team.assignedPackId = target.value || null;
      persistSetup();
      render();
      return;
    }

    const setting = target.dataset.setting;
    if (!setting) return;
    const settings = state.setup.settings;

    if (setting === 'roundDuration') {
      if (target.value === 'custom') {
        settings.roundDuration = 180;
        persistSetup();
        render();
        focusSoon('[data-duration-custom]');
        return;
      }
      const value = Number(target.value);
      if (ROUND_DURATION_OPTIONS.includes(value as (typeof ROUND_DURATION_OPTIONS)[number])) {
        settings.roundDuration = value;
      }
      persistSetup();
      render();
      return;
    } else if (setting === 'roundsCount') {
      const value = Number(target.value);
      if (ROUNDS_COUNT_OPTIONS.includes(value as (typeof ROUNDS_COUNT_OPTIONS)[number])) {
        settings.roundsCount = value;
      }
    } else if (setting === 'skipPenalty') {
      settings.skipPenalty = target.value === '0' ? 0 : 1;
    }

    persistSetup();
    return;
  }

  if (target instanceof HTMLInputElement) {
    if (target.dataset.durationCustom !== undefined) {
      const parsed = Math.round(Number(target.value));
      const clamped = Number.isFinite(parsed)
        ? Math.min(MAX_ROUND_DURATION, Math.max(MIN_ROUND_DURATION, parsed))
        : state.setup.settings.roundDuration;
      state.setup.settings.roundDuration = clamped;
      target.value = String(clamped);
      persistSetup();
      return;
    }

    if (target.dataset.packToggle !== undefined) {
      const packId = target.value;
      const selected = new Set(state.setup.settings.selectedPackIds);
      if (target.checked) selected.add(packId);
      else selected.delete(packId);
      state.setup.settings.selectedPackIds = [...selected];
      persistSetup();
      render();
      return;
    }

    if (target.dataset.importInput !== undefined) {
      const file = target.files?.[0];
      target.value = '';
      if (file) void importPacksFile(file);
    }
  }
});

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  if (event.key === 'Escape' && state.modal) {
    if (state.packEditor) {
      cancelPackEditor();
    } else {
      closePacksModal();
    }
    return;
  }

  if (state.view !== 'playing' || state.modal) return;
  if (event.repeat) return;

  const target = event.target;
  if (target instanceof Element && target.closest('button, input, textarea, select, a')) return;

  if (event.key === ' ' || event.code === 'Space' || event.key === 'Enter') {
    event.preventDefault();
    handleGuess();
  } else if (
    event.code === 'KeyS' ||
    event.key === 's' ||
    event.key === 'S' ||
    event.key === 'ы' ||
    event.key === 'Ы' ||
    event.key === 'ArrowRight'
  ) {
    event.preventDefault();
    handleSkip();
  }
});

render();
