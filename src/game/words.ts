import type { GameSettings, TeamColor, WordEntry, WordPack } from './types';
import { SLANG_PACKS } from './slangPacks';

export const TEAM_COLORS: TeamColor[] = [
  { id: 'coral', value: '#ff5d5d', soft: '#ffe1e1' },
  { id: 'teal', value: '#16b8a6', soft: '#d9f7f3' },
  { id: 'violet', value: '#7c5cff', soft: '#ece7ff' },
  { id: 'amber', value: '#f2b705', soft: '#fff2c2' },
  { id: 'pink', value: '#ff69b4', soft: '#ffe1f1' },
  { id: 'blue', value: '#3d8bff', soft: '#e0edff' },
  { id: 'green', value: '#3bb273', soft: '#dff5e8' },
  { id: 'orange', value: '#ff8a3d', soft: '#ffeadb' },
];

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 6;
export const ROUND_DURATION_OPTIONS = [30, 45, 60, 90, 120] as const;
export const MIN_ROUND_DURATION = 10;
export const MAX_ROUND_DURATION = 600;
export const ROUNDS_COUNT_OPTIONS = [1, 2, 3, 5] as const;

/**
 * Built-in packs intentionally stay plain words: optional card details
 * (description/example) are a feature for custom and future imported packs only.
 */
function plainEntries(words: string[]): WordEntry[] {
  return words.map((word) => ({ word }));
}

export const BUILTIN_PACKS: WordPack[] = [
  {
    id: 'basic',
    name: 'Базовый',
    description: 'Всё, что окружает нас каждый день',
    builtin: true,
    words: plainEntries([
      'Солнце',
      'Дождь',
      'Кофе',
      'Телефон',
      'Будильник',
      'Зонт',
      'Рюкзак',
      'Зеркало',
      'Лестница',
      'Подушка',
      'Холодильник',
      'Пылесос',
      'Часы',
      'Ключи',
      'Деньги',
      'Письмо',
      'Праздник',
      'Сосед',
      'Очередь',
      'Пробка',
      'Отпуск',
      'Спортзал',
      'Кинотеатр',
      'Магазин',
      'Лифт',
      'Балкон',
      'Кошелёк',
      'Зарядка',
    ]),
  },
  {
    id: 'food',
    name: 'Еда и напитки',
    description: 'От пельменей до лимонада',
    builtin: true,
    words: plainEntries([
      'Пельмени',
      'Борщ',
      'Пицца',
      'Суши',
      'Шашлык',
      'Мороженое',
      'Шоколад',
      'Блины',
      'Оливье',
      'Арбуз',
      'Попкорн',
      'Кофе с молоком',
      'Чай',
      'Кола',
      'Сыр',
      'Бананы',
      'Кукуруза',
      'Хлеб',
      'Пряники',
      'Мёд',
      'Лимонад',
      'Картошка фри',
      'Гамбургер',
      'Сгущёнка',
      'Клубника',
      'Авокадо',
      'Чеснок',
      'Торт',
    ]),
  },
  {
    id: 'movies',
    name: 'Кино и сериалы',
    description: 'Культовые фильмы и любимые шоу',
    builtin: true,
    words: plainEntries([
      'Титаник',
      'Гарри Поттер',
      'Звёздные войны',
      'Терминатор',
      'Шрек',
      'Матрица',
      'Мстители',
      'Пираты Карибского моря',
      'Один дома',
      'Ирония судьбы',
      'Властелин колец',
      'Джокер',
      'Назад в будущее',
      'Король Лев',
      'Человек-паук',
      'Форрест Гамп',
      'Интерстеллар',
      'Игра престолов',
      'Друзья',
      'Кухня',
      'Офис',
      'Шерлок',
      'Ведьмак',
      'Мандалорец',
      'Аватар',
      'Парк юрского периода',
      'Крик',
      'Бригада',
    ]),
  },
  {
    id: 'animals',
    name: 'Животные',
    description: 'Звери, птицы и обитатели океана',
    builtin: true,
    words: plainEntries([
      'Слон',
      'Жираф',
      'Пингвин',
      'Крокодил',
      'Ёжик',
      'Бегемот',
      'Кенгуру',
      'Панда',
      'Ленивец',
      'Хамелеон',
      'Дельфин',
      'Акула',
      'Сова',
      'Попугай',
      'Страус',
      'Белка',
      'Верблюд',
      'Тигр',
      'Лев',
      'Зебра',
      'Обезьяна',
      'Кит',
      'Осьминог',
      'Медуза',
      'Улитка',
      'Бобр',
      'Лиса',
      'Коала',
    ]),
  },
  {
    id: 'tech',
    name: 'Технологии',
    description: 'Гаджеты, интернет и цифровая жизнь',
    builtin: true,
    words: plainEntries([
      'Интернет',
      'Смартфон',
      'Ноутбук',
      'Наушники',
      'Робот',
      'Искусственный интеллект',
      'Пароль',
      'Вирус',
      'Принтер',
      'Клавиатура',
      'Монитор',
      'Зарядка',
      'Блютус',
      'Камера',
      'Дрон',
      'Виртуальная реальность',
      'Соцсети',
      'Мем',
      'Стрим',
      'Хакер',
      'Браузер',
      'Облако',
      'Апдейт',
      'Селфи',
      'Навигатор',
      'Электронная почта',
      'Умные часы',
      'Скриншот',
    ]),
  },
  {
    id: 'travel',
    name: 'Путешествия',
    description: 'Дорога, отпуск и новые места',
    builtin: true,
    words: plainEntries([
      'Самолёт',
      'Поезд',
      'Чемодан',
      'Паспорт',
      'Отель',
      'Пляж',
      'Горы',
      'Палатка',
      'Экскурсия',
      'Билет',
      'Аэропорт',
      'Вокзал',
      'Море',
      'Остров',
      'Пустыня',
      'Водопад',
      'Карта',
      'Компас',
      'Рюкзак',
      'Хостел',
      'Круиз',
      'Таможня',
      'Сувенир',
      'Закат',
      'Метро',
      'Такси',
      'Велосипед',
      'Поход',
    ]),
  },
  {
    id: 'sport',
    name: 'Спорт',
    description: 'Игры, рекорды и большие победы',
    builtin: true,
    words: plainEntries([
      'Футбол',
      'Баскетбол',
      'Волейбол',
      'Теннис',
      'Хоккей',
      'Фигурное катание',
      'Плавание',
      'Бокс',
      'Шахматы',
      'Олимпиада',
      'Марафон',
      'Йога',
      'Скалолазание',
      'Сноуборд',
      'Лыжи',
      'Гимнастика',
      'Боксёрская груша',
      'Бассейн',
      'Стадион',
      'Тренер',
      'Судья',
      'Медаль',
      'Кубок',
      'Эстафета',
      'Прыжки в высоту',
      'Сёрфинг',
      'Скейтборд',
      'Бадминтон',
    ]),
  },
  {
    id: 'professions',
    name: 'Профессии',
    description: 'Кем можно стать, когда вырастешь',
    builtin: true,
    words: plainEntries([
      'Врач',
      'Учитель',
      'Повар',
      'Пожарный',
      'Полицейский',
      'Космонавт',
      'Пилот',
      'Программист',
      'Дизайнер',
      'Фотограф',
      'Журналист',
      'Барбер',
      'Официант',
      'Ветеринар',
      'Строитель',
      'Механик',
      'Актёр',
      'Музыкант',
      'Художник',
      'Библиотекарь',
      'Электрик',
      'Психолог',
      'Стоматолог',
      'Дальнобойщик',
      'Парикмахер',
      'Садовник',
      'Ведущий',
      'Медсестра',
    ]),
  },
  ...SLANG_PACKS,
];

export const DEFAULT_SETTINGS: GameSettings = {
  roundDuration: 60,
  skipPenalty: 1,
  roundsCount: 3,
  soundEnabled: true,
  selectedPackIds: ['basic', 'food', 'movies', 'animals'],
};

export function createTeamColor(index: number): string {
  return TEAM_COLORS[index % TEAM_COLORS.length]?.value ?? TEAM_COLORS[0].value;
}

export function normalizeWord(word: string): string {
  return word.trim().replace(/\s+/g, ' ');
}

export function createWordEntry(word: string, description = '', example = ''): WordEntry | null {
  const cleanWord = normalizeWord(word);
  if (!cleanWord) return null;

  const cleanDescription = description.trim().replace(/\s+/g, ' ');
  const cleanExample = example.trim().replace(/\s+/g, ' ');
  const entry: WordEntry = { word: cleanWord };
  if (cleanDescription) entry.description = cleanDescription;
  if (cleanExample) entry.example = cleanExample;
  return entry;
}

export function normalizeWordEntry(raw: unknown): WordEntry | null {
  if (typeof raw === 'string') return createWordEntry(raw);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const candidate = raw as { word?: unknown; description?: unknown; example?: unknown };
  if (typeof candidate.word !== 'string') return null;

  return createWordEntry(
    candidate.word,
    typeof candidate.description === 'string' ? candidate.description : '',
    typeof candidate.example === 'string' ? candidate.example : '',
  );
}

export function dedupeWordEntries(entries: WordEntry[]): WordEntry[] {
  const result: WordEntry[] = [];
  const indexByKey = new Map<string, number>();

  for (const entry of entries) {
    const normalized = createWordEntry(entry.word, entry.description ?? '', entry.example ?? '');
    if (!normalized) continue;

    const key = normalized.word.toLocaleLowerCase('ru-RU');
    const existingIndex = indexByKey.get(key);
    if (existingIndex === undefined) {
      indexByKey.set(key, result.length);
      result.push(normalized);
      continue;
    }

    const existing = result[existingIndex] as WordEntry;
    if (!existing.description && !existing.example && (normalized.description || normalized.example)) {
      result[existingIndex] = normalized;
    }
  }

  return result;
}

export function collectWords(packs: WordPack[]): WordEntry[] {
  return dedupeWordEntries(packs.flatMap((pack) => pack.words));
}
