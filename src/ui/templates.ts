import {
  getCurrentTeam,
  getGuessedCount,
  getSkippedCount,
  getTurnScore,
} from '../game/engine';
import { serializeWordsForEditor } from '../game/packs';
import type { GameState, Team, WordPack } from '../game/types';
import {
  BUILTIN_PACKS,
  MAX_ROUND_DURATION,
  MAX_TEAMS,
  MIN_ROUND_DURATION,
  MIN_TEAMS,
  ROUNDS_COUNT_OPTIONS,
  ROUND_DURATION_OPTIONS,
  TEAM_COLORS,
  collectWords,
} from '../game/words';
import type { AppState, PackMessage } from './state';

export const TIMER_RADIUS = 52;
export const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function pluralizeRu(count: number, forms: [string, string, string]): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

function wordCountLabel(count: number): string {
  return `${count} ${pluralizeRu(count, ['слово', 'слова', 'слов'])}`;
}

function teamsCountLabel(count: number): string {
  return `${count} ${pluralizeRu(count, ['команда', 'команды', 'команд'])}`;
}

function teamColors(color: string): { value: string; soft: string } {
  const found = TEAM_COLORS.find((item) => item.value === color);
  return found ?? TEAM_COLORS[0];
}

function teamStyle(color: string): string {
  const info = teamColors(color);
  return `--team-color:${info.value};--team-soft:${info.soft};`;
}

function teamInitial(name: string): string {
  return (name.trim()[0] ?? 'К').toLocaleUpperCase('ru-RU');
}

function toggleAttribute(condition: boolean, attribute: string): string {
  return condition ? `${attribute} ` : '';
}

function renderDecor(): string {
  const shapes = Array.from({ length: 12 }, (_, index) => {
    const left = (index * 29 + 7) % 100;
    const top = (index * 43 + 11) % 100;
    const delay = ((index * 17) % 40) / 10;
    const duration = 6 + ((index * 7) % 50) / 10;
    const kind = index % 3 === 0 ? 'dot' : index % 3 === 1 ? 'ring' : 'dash';
    return `<span class="decor-shape decor-shape--${kind}" style="--left:${left}%;--top:${top}%;--delay:-${delay}s;--duration:${duration}s;"></span>`;
  }).join('');
  return `<div class="decor-layer" aria-hidden="true">${shapes}</div>`;
}

function renderTopbar(state: AppState): string {
  const soundOn = state.setup.settings.soundEnabled;
  return `
    <header class="topbar">
      <div class="brand">
        <span class="brand__mark" aria-hidden="true">A</span>
        <span class="brand__text">
          <span class="brand__name">Alias</span>
          <span class="brand__tagline">вечеринка в словах</span>
        </span>
      </div>
      <button
        class="icon-btn sound-btn"
        type="button"
        data-action="toggle-sound"
        aria-pressed="${soundOn}"
        aria-label="${soundOn ? 'Выключить звук' : 'Включить звук'}"
        title="${soundOn ? 'Звук включён' : 'Звук выключен'}"
      >${soundOn ? '🔊' : '🔇'}</button>
    </header>
  `;
}

function renderHeroCards(): string {
  return `
    <div class="hero__cards" aria-hidden="true">
      <span class="sample-card sample-card--one">Космонавт</span>
      <span class="sample-card sample-card--two">Пельмени</span>
      <span class="sample-card sample-card--three">Титаник</span>
    </div>
  `;
}

function renderTeamRow(
  team: { id: string; name: string; color: string; assignedPackId?: string | null },
  canRemove: boolean,
  allPacks: WordPack[],
): string {
  const assignedPackId = team.assignedPackId ?? '';
  const packOptions = allPacks
    .map(
      (pack) =>
        `<option value="${escapeHtml(pack.id)}" ${toggleAttribute(assignedPackId === pack.id, 'selected')}>${escapeHtml(pack.name)}</option>`,
    )
    .join('');

  return `
    <div class="team-row" style="${teamStyle(team.color)}">
      <span class="team-dot" aria-hidden="true"></span>
      <input
        class="input team-input"
        type="text"
        data-team-name="${escapeHtml(team.id)}"
        value="${escapeHtml(team.name)}"
        maxlength="40"
        placeholder="Название команды"
        aria-label="Название команды"
      />
      ${
        canRemove
          ? `<button class="icon-btn icon-btn--small" type="button" data-action="remove-team" data-id="${escapeHtml(team.id)}" aria-label="Удалить команду" title="Удалить команду">×</button>`
          : ''
      }
      <label class="team-pack-field">
        <span class="team-pack-field__label">Словарь</span>
        <select
          class="input team-pack-select"
          data-team-pack="${escapeHtml(team.id)}"
          aria-label="Словарь команды ${escapeHtml(team.name || 'Команда')}"
        >
          <option value="" ${toggleAttribute(assignedPackId === '', 'selected')}>Общие наборы</option>
          ${packOptions}
        </select>
      </label>
    </div>
  `;
}

function renderPackChip(pack: WordPack, selected: boolean): string {
  return `
    <label class="pack-chip ${selected ? 'is-selected' : ''}">
      <input type="checkbox" data-pack-toggle value="${escapeHtml(pack.id)}" ${toggleAttribute(selected, 'checked')} />
      <span class="pack-chip__check" aria-hidden="true"></span>
      <span class="pack-chip__body">
        <span class="pack-chip__name">${escapeHtml(pack.name)}${pack.builtin ? '' : ' <em>свой</em>'}</span>
        <span class="pack-chip__meta">${wordCountLabel(pack.words.length)}</span>
      </span>
    </label>
  `;
}

function renderSetup(state: AppState, allPacks: WordPack[]): string {
  const { teams, settings } = state.setup;
  const selectedIds = new Set(settings.selectedPackIds);
  const selectedPacks = allPacks.filter((pack) => selectedIds.has(pack.id));
  const teamPacks = teams.map((team) =>
    team.assignedPackId ? allPacks.filter((pack) => pack.id === team.assignedPackId) : selectedPacks,
  );
  const emptyTeamIndex = teams.findIndex((_, index) =>
    (teamPacks[index] ?? []).every((pack) => pack.words.length === 0),
  );
  const emptyTeam = emptyTeamIndex >= 0 ? teams[emptyTeamIndex] : undefined;
  const totalWords = collectWords(teamPacks.flat()).length;
  const canStart = !emptyTeam && teams.length >= MIN_TEAMS;
  const wordsHint = emptyTeam
    ? `У команды «${emptyTeam.name || 'Команда'}» нет слов — выберите набор или назначьте ей словарь`
    : `В игре ${wordCountLabel(totalWords)}`;

  const isPresetDuration = ROUND_DURATION_OPTIONS.includes(
    settings.roundDuration as (typeof ROUND_DURATION_OPTIONS)[number],
  );
  const durationOptions = `${ROUND_DURATION_OPTIONS.map(
    (value) => `<option value="${value}" ${toggleAttribute(value === settings.roundDuration, 'selected')}>${value} секунд</option>`,
  ).join('')}<option value="custom" ${toggleAttribute(!isPresetDuration, 'selected')}>Своё время…</option>`;

  const roundsOptions = ROUNDS_COUNT_OPTIONS.map(
    (value) =>
      `<option value="${value}" ${toggleAttribute(value === settings.roundsCount, 'selected')}>${value} ${pluralizeRu(value, ['раунд', 'раунда', 'раундов'])}</option>`,
  ).join('');

  return `
    <main class="screen screen--setup">
      <section class="hero">
        <div class="hero__copy">
          <span class="eyebrow eyebrow--pill">Игра для компании</span>
          <h1>Объясняй.<br /><span class="text-gradient">Угадывай.</span><br />Побеждай!</h1>
          <p class="hero__lead">Собирайте команды, выбирайте наборы слов и передавайте устройство. Один объясняет — все угадывают!</p>
        </div>
        ${renderHeroCards()}
      </section>

      <div class="setup-grid">
        <section class="panel card">
          <div class="panel__head">
            <div>
              <p class="eyebrow">Шаг 1</p>
              <h2>Команды</h2>
            </div>
            <span class="muted">${teamsCountLabel(teams.length)} из ${MAX_TEAMS}</span>
          </div>
          <div class="team-list">
            ${teams.map((team) => renderTeamRow(team, teams.length > MIN_TEAMS, allPacks)).join('')}
          </div>
          <button class="btn btn--ghost btn--full" type="button" data-action="add-team" ${toggleAttribute(teams.length >= MAX_TEAMS, 'disabled')}>
            + Добавить команду
          </button>
        </section>

        <section class="panel card">
          <div class="panel__head">
            <div>
              <p class="eyebrow">Шаг 2</p>
              <h2>Правила и слова</h2>
            </div>
          </div>

          <div class="setting-grid">
            <div class="field">
              <span>Время раунда</span>
              <select class="input" data-setting="roundDuration" aria-label="Время раунда">${durationOptions}</select>
              ${
                isPresetDuration
                  ? ''
                  : `<div class="duration-custom">
                      <input
                        class="input"
                        type="number"
                        inputmode="numeric"
                        min="${MIN_ROUND_DURATION}"
                        max="${MAX_ROUND_DURATION}"
                        step="1"
                        data-duration-custom
                        value="${settings.roundDuration}"
                        aria-label="Своё время раунда в секундах"
                      />
                      <span class="duration-custom__unit">сек</span>
                    </div>`
              }
            </div>
            <label class="field">
              <span>Раундов на команду</span>
              <select class="input" data-setting="roundsCount" aria-label="Раундов на команду">${roundsOptions}</select>
            </label>
            <label class="field">
              <span>Штраф за пропуск</span>
              <select class="input" data-setting="skipPenalty" aria-label="Штраф за пропуск">
                <option value="1" ${toggleAttribute(settings.skipPenalty === 1, 'selected')}>−1 очко</option>
                <option value="0" ${toggleAttribute(settings.skipPenalty === 0, 'selected')}>Без штрафа</option>
              </select>
            </label>
          </div>

          <div class="pack-section">
            <div class="panel__head panel__head--tight">
              <h3>Наборы слов</h3>
              <button class="link-btn" type="button" data-action="open-packs">Управлять наборами</button>
            </div>
            <div class="pack-grid">
              ${allPacks.map((pack) => renderPackChip(pack, selectedIds.has(pack.id))).join('')}
            </div>
            <p class="hint">${escapeHtml(wordsHint)}</p>
          </div>
        </section>
      </div>

      <div class="start-bar">
        <button class="btn btn--primary btn--xl" type="button" data-action="start-game" ${toggleAttribute(!canStart, 'disabled')}>
          Начать игру <span aria-hidden="true">→</span>
        </button>
        <p class="hint start-bar__hint">Понадобится только это устройство — всё работает без интернета после загрузки.</p>
      </div>
    </main>
  `;
}

function renderReady(game: GameState, allPacks: WordPack[]): string {
  const team = getCurrentTeam(game);
  const assignedPack = team.assignedPackId
    ? allPacks.find((pack) => pack.id === team.assignedPackId)
    : undefined;
  return `
    <main class="screen screen--center screen--ready" style="${teamStyle(team.color)}">
      <div class="round-chip">Раунд ${game.roundNumber} из ${game.settings.roundsCount}</div>
      <section class="card ready-card">
        <div class="team-avatar" aria-hidden="true">${escapeHtml(teamInitial(team.name))}</div>
        <p class="eyebrow">Сейчас объясняет</p>
        <h1 class="ready-card__team">${escapeHtml(team.name)}</h1>
        ${
          assignedPack
            ? `<p class="ready-card__pack">Словарь команды: <b>${escapeHtml(assignedPack.name)}</b></p>`
            : ''
        }
        <p class="ready-card__lead">Один игрок команды берёт устройство и объясняет слова. Остальные угадывают как можно быстрее!</p>
        <ul class="rules-list">
          <li>Объясняй словами, синонимами и ассоциациями</li>
          <li>Не называй однокоренные слова и не переводи на другой язык</li>
          <li>Не показывай пальцами, предметами и не рисуй</li>
        </ul>
        <button class="btn btn--primary btn--xl btn--full" type="button" data-action="start-turn">
          Я готов — начать раунд
        </button>
      </section>
      <button class="link-btn" type="button" data-action="back-to-setup">← Вернуться в лобби</button>
    </main>
  `;
}

function renderPlaying(state: AppState, game: GameState): string {
  const team = getCurrentTeam(game);
  const durationMs = Math.max(1, game.settings.roundDuration * 1000);
  const progress = Math.min(1, Math.max(0, state.timeLeftMs / durationMs));
  const seconds = Math.max(0, Math.ceil(state.timeLeftMs / 1000));
  const dashOffset = TIMER_CIRCUMFERENCE * (1 - progress);
  const guessed = getGuessedCount(game.turnResults);
  const skipped = getSkippedCount(game.turnResults);
  const penaltyLabel = game.settings.skipPenalty === 0 ? '0' : '−1';
  const currentEntry = game.currentWord;
  const hasDetails = Boolean(currentEntry?.description || currentEntry?.example);

  return `
    <main class="screen screen--playing" style="${teamStyle(team.color)}">
      <div class="play-top">
        <div class="team-pill">
          <span class="team-dot" aria-hidden="true"></span>
          <span>${escapeHtml(team.name)}</span>
        </div>
        <div class="play-meta">Раунд ${game.roundNumber}/${game.settings.roundsCount}</div>
        <div class="timer ${seconds <= 10 ? 'timer--low' : ''} ${seconds >= 100 ? 'timer--wide' : ''}" data-timer>
          <svg class="timer__ring" viewBox="0 0 120 120" aria-hidden="true">
            <circle class="timer__track" cx="60" cy="60" r="${TIMER_RADIUS}" />
            <circle
              class="timer__progress"
              data-timer-ring
              cx="60"
              cy="60"
              r="${TIMER_RADIUS}"
              stroke-dasharray="${TIMER_CIRCUMFERENCE.toFixed(2)}"
              stroke-dashoffset="${dashOffset.toFixed(2)}"
            />
          </svg>
          <span class="timer__value" data-timer-seconds>${seconds}</span>
        </div>
      </div>

      <div class="word-stage">
        <div class="word-card ${hasDetails ? 'has-details' : ''}">
          <span class="word-card__label">Объясни слово</span>
          <strong class="word-card__word" aria-live="polite">${escapeHtml(currentEntry?.word ?? '')}</strong>
          ${
            hasDetails
              ? `<div class="word-card__details">
                  ${
                    currentEntry?.description
                      ? `<p class="word-card__detail"><span class="word-card__detail-label">Что это</span>${escapeHtml(currentEntry.description)}</p>`
                      : ''
                  }
                  ${
                    currentEntry?.example
                      ? `<p class="word-card__detail word-card__detail--example"><span class="word-card__detail-label">Например</span>${escapeHtml(currentEntry.example)}</p>`
                      : ''
                  }
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="score-strip">
        <span class="score-pill" aria-live="polite">Очки команды: <b>${team.score}</b></span>
        <span class="turn-stat">✅ ${guessed} <span class="turn-stat__sep">·</span> ⏭ ${skipped}</span>
      </div>

      <div class="play-actions">
        <button class="btn btn--skip btn--action" type="button" data-action="skip">
          <span class="btn__key">S</span>
          <span class="btn__label">Пропустить</span>
          <span class="btn__pts">${penaltyLabel}</span>
        </button>
        <button class="btn btn--success btn--action" type="button" data-action="guess">
          <span class="btn__key">Пробел</span>
          <span class="btn__label">Угадали</span>
          <span class="btn__pts">+1</span>
        </button>
      </div>
    </main>
  `;
}

function renderSummary(game: GameState): string {
  const team = getCurrentTeam(game);
  const turnScore = getTurnScore(game.turnResults, game.settings.skipPenalty);
  const guessed = getGuessedCount(game.turnResults);
  const skipped = getSkippedCount(game.turnResults);
  const isLastTurn = game.turnIndex + 1 >= game.totalTurns;
  const scoreSign = turnScore > 0 ? '+' : '';
  const penaltyLabel = game.settings.skipPenalty === 0 ? '0' : '−1';

  const results = game.turnResults.length
    ? game.turnResults
        .map(
          (item) => `
            <li class="result-item result-item--${item.result}">
              <span class="result-item__icon" aria-hidden="true">${item.result === 'guessed' ? '✅' : '⏭'}</span>
              <span class="result-item__word">${escapeHtml(item.word.word)}</span>
              <span class="result-item__pts">${item.result === 'guessed' ? '+1' : penaltyLabel}</span>
            </li>
          `,
        )
        .join('')
    : '<li class="result-empty">Время вышло, но слова ещё не начались — в следующий раз получится!</li>';

  return `
    <main class="screen screen--center screen--summary" style="${teamStyle(team.color)}">
      <div class="round-chip">Раунд ${game.roundNumber} из ${game.settings.roundsCount}</div>
      <section class="card summary-card">
        <div class="summary-head">
          <div class="team-avatar" aria-hidden="true">${escapeHtml(teamInitial(team.name))}</div>
          <div class="summary-head__text">
            <p class="eyebrow">Раунд завершён</p>
            <h1>${escapeHtml(team.name)}</h1>
          </div>
          <div class="summary-score ${turnScore < 0 ? 'is-negative' : ''}">${scoreSign}${turnScore}</div>
        </div>

        <p class="summary-sub">
          Угадано: <b>${guessed}</b> · Пропущено: <b>${skipped}</b> · Всего очков: <b>${team.score}</b>
        </p>

        <ul class="result-list">${results}</ul>

        <button class="btn btn--primary btn--xl btn--full" type="button" data-action="next-turn">
          ${isLastTurn ? 'Показать итоги игры' : 'Следующая команда'} <span aria-hidden="true">→</span>
        </button>
      </section>
    </main>
  `;
}

function renderConfetti(): string {
  const colors = ['#ff5d5d', '#ffd447', '#16b8a6', '#7c5cff', '#ff69b4', '#3d8bff', '#ff8a3d'];
  const pieces = Array.from({ length: 56 }, (_, index) => {
    const left = (index * 37 + 5) % 100;
    const delay = ((index * 13) % 24) / 10;
    const duration = 3.6 + ((index * 7) % 28) / 10;
    const size = 8 + ((index * 5) % 12);
    const rotate = (index * 47) % 360;
    const color = colors[index % colors.length];
    return `<span class="confetti__piece" style="--left:${left}%;--delay:${delay}s;--duration:${duration}s;--size:${size}px;--rotate:${rotate}deg;--color:${color};"></span>`;
  }).join('');
  return `<div class="confetti" aria-hidden="true">${pieces}</div>`;
}

function renderScoreboard(game: GameState): string {
  const sorted = [...game.teams].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ru'));
  const placeFor = (team: Team): number => 1 + sorted.filter((other) => other.score > team.score).length;
  const medals: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

  return `
    <ol class="scoreboard">
      ${sorted
        .map((team) => {
          const place = placeFor(team);
          return `
            <li class="score-row ${place === 1 ? 'is-winner' : ''}" style="${teamStyle(team.color)}">
              <span class="score-row__place" aria-label="${place} место">${medals[place] ?? place}</span>
              <span class="team-dot" aria-hidden="true"></span>
              <span class="score-row__name">${escapeHtml(team.name)}</span>
              <span class="score-row__score">${team.score}</span>
            </li>
          `;
        })
        .join('')}
    </ol>
  `;
}

function renderGameover(game: GameState): string {
  const winners = game.teams.filter((team) => game.winnerIds.includes(team.id));
  const winnerNames = winners.map((team) => escapeHtml(team.name));
  const namesText =
    winnerNames.length > 1
      ? `${winnerNames.slice(0, -1).join(', ')} и ${winnerNames[winnerNames.length - 1]}`
      : (winnerNames[0] ?? '');
  const title = winners.length > 1 ? 'Ничья!' : 'Победа!';

  return `
    <main class="screen screen--center screen--gameover">
      ${renderConfetti()}
      <section class="card gameover-card">
        <div class="trophy" aria-hidden="true">🏆</div>
        <p class="eyebrow">Игра окончена</p>
        <h1>${title}</h1>
        <p class="winner-names">${namesText}</p>
        ${renderScoreboard(game)}
        <div class="gameover-actions">
          <button class="btn btn--primary btn--xl btn--full" type="button" data-action="rematch">Сыграть ещё</button>
          <button class="btn btn--ghost btn--full" type="button" data-action="back-to-setup">Изменить настройки</button>
        </div>
      </section>
    </main>
  `;
}

function renderPackMessage(message: PackMessage | null): string {
  return `<p class="form-message ${message ? `form-message--${message.tone}` : ''}" data-pack-message role="status">${message ? escapeHtml(message.text) : ''}</p>`;
}

function renderPackEditor(state: AppState): string {
  const editingId = state.packEditor?.packId ?? null;
  const pack = editingId ? state.customPacks.find((item) => item.id === editingId) : undefined;
  const title = pack ? 'Редактировать набор' : 'Новый набор';

  return `
    <form class="pack-editor" novalidate>
      <div class="panel__head panel__head--tight">
        <h3>${title}</h3>
      </div>
      <label class="field">
        <span>Название</span>
        <input class="input" type="text" data-pack-name value="${escapeHtml(pack?.name ?? '')}" maxlength="60" placeholder="Например, Корпоратив" aria-label="Название набора" />
      </label>
      <label class="field">
        <span>Описание <em>необязательно</em></span>
        <input class="input" type="text" data-pack-description value="${escapeHtml(pack?.description ?? '')}" maxlength="140" placeholder="Для каких случаев этот набор" aria-label="Описание набора" />
      </label>
      <label class="field">
        <span>Слова — по одному в строке</span>
        <textarea class="input textarea" data-pack-words rows="8" placeholder="Космонавт&#10;Термин | Что это такое | Предложение, в котором употребляется" aria-label="Слова набора, по одному в строке">${escapeHtml(pack ? serializeWordsForEditor(pack.words) : '')}</textarea>
      </label>
      <p class="hint">Пустые строки и дубликаты уберутся автоматически. Максимум 1000 слов. Необязательно: после слова можно добавить описание и пример через <code>|</code> — «Слово | Что это | Пример».</p>
      <div class="form-actions">
        <button class="btn btn--primary" type="button" data-action="save-pack">Сохранить</button>
        <button class="btn btn--ghost" type="button" data-action="cancel-pack">Отмена</button>
      </div>
    </form>
  `;
}

function renderPacksList(state: AppState): string {
  const customCards = state.customPacks.length
    ? state.customPacks
        .map(
          (pack) => `
            <li class="pack-row">
              <div class="pack-row__info">
                <strong>${escapeHtml(pack.name)}</strong>
                <span class="muted">${wordCountLabel(pack.words.length)}${pack.description ? ` · ${escapeHtml(pack.description)}` : ''}</span>
              </div>
              <div class="pack-row__actions">
                <button class="icon-btn icon-btn--small" type="button" data-action="edit-pack" data-id="${escapeHtml(pack.id)}" aria-label="Изменить набор ${escapeHtml(pack.name)}" title="Изменить">✎</button>
                <button class="icon-btn icon-btn--small" type="button" data-action="delete-pack" data-id="${escapeHtml(pack.id)}" aria-label="Удалить набор ${escapeHtml(pack.name)}" title="Удалить">🗑</button>
              </div>
            </li>
          `,
        )
        .join('')
    : '<li class="result-empty">Своих наборов пока нет. Создайте первый или импортируйте JSON!</li>';

  const builtinList = BUILTIN_PACKS.map(
    (pack) => `
      <li class="pack-row pack-row--builtin">
        <div class="pack-row__info">
          <strong>${escapeHtml(pack.name)}</strong>
          <span class="muted">${wordCountLabel(pack.words.length)} · ${escapeHtml(pack.description)}</span>
        </div>
        <span class="pack-row__badge">встроенный</span>
      </li>
    `,
  ).join('');

  return `
    <div class="pack-toolbar">
      <button class="btn btn--primary" type="button" data-action="new-pack">+ Создать набор</button>
      <button class="btn btn--ghost" type="button" data-action="import-packs">Импорт JSON</button>
      <button class="btn btn--ghost" type="button" data-action="export-packs" ${toggleAttribute(state.customPacks.length === 0, 'disabled')}>Экспорт</button>
      <input class="visually-hidden" type="file" accept="application/json,.json" data-import-input tabindex="-1" aria-label="Файл с наборами JSON" />
    </div>
    ${renderPackMessage(state.packMessage)}
    <div class="packs-modal__section">
      <h3>Мои наборы</h3>
      <ul class="pack-list">${customCards}</ul>
    </div>
    <div class="packs-modal__section">
      <h3>Встроенные наборы</h3>
      <ul class="pack-list">${builtinList}</ul>
    </div>
    <details class="import-help">
      <summary>Формат JSON для импорта</summary>
      <p class="hint">Массив наборов или объект <code>{"packs": [...]}</code>. У каждого набора есть <code>name</code>, необязательное <code>description</code> и массив слов <code>words</code>. Слово — строка или объект с необязательными <code>description</code> и <code>example</code>.</p>
      <pre><code>[
  {
    "name": "Мой набор",
    "description": "Для друзей",
    "words": [
      "Космонавт",
      {
        "word": "Термин",
        "description": "Что это такое",
        "example": "Предложение, в котором употребляется слово."
      }
    ]
  }
]</code></pre>
    </details>
  `;
}

function renderPacksModal(state: AppState): string {
  if (state.modal !== 'packs') return '';
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="modal card" role="dialog" aria-modal="true" aria-labelledby="packs-title" data-modal-panel>
        <header class="modal__head">
          <div>
            <p class="eyebrow">Библиотека</p>
            <h2 id="packs-title">Наборы слов</h2>
          </div>
          <button class="icon-btn" type="button" data-action="close-modal" aria-label="Закрыть">×</button>
        </header>
        ${state.packEditor ? renderPackEditor(state) : renderPacksList(state)}
      </section>
    </div>
  `;
}

export function renderApp(state: AppState, allPacks: WordPack[]): string {
  const game = state.game;
  let screen = '';

  if (state.view === 'setup' || !game) {
    screen = renderSetup(state, allPacks);
  } else if (state.view === 'ready') {
    screen = renderReady(game, allPacks);
  } else if (state.view === 'playing') {
    screen = renderPlaying(state, game);
  } else if (state.view === 'summary') {
    screen = renderSummary(game);
  } else {
    screen = renderGameover(game);
  }

  return `
    ${renderDecor()}
    <div class="app app--${state.view}">
      ${renderTopbar(state)}
      ${screen}
      ${renderPacksModal(state)}
    </div>
  `;
}
