# AGENTS.md

## Project

Static Russian-language Alias party game for GitHub Pages (`OrigamiKill/alias`). Vanilla TypeScript + CSS/HTML, bundled with Vite; no UI framework, backend, or network APIs. Gameplay is local pass-and-play on one device, **mobile-first**: phones are the primary target, desktop is secondary.

## Commands

- `npm run dev` — Vite dev server at `/alias/` (use `http://localhost:5173/alias/`).
- `npm run typecheck` — `tsc --noEmit`.
- `npm test` — Vitest unit tests in `tests/*.test.ts`.
- `npm run build` — typecheck, then production build into `dist/`.
- `npm run preview` — serve the production build.

Before pushing, run `npm run typecheck && npm test && npm run build`. CI runs `npm test` and `npm run build` on pushes to `main`.

## Architecture

- `src/game/engine.ts` — pure game state transitions (turn start, guess/skip, finish, advance, winners); keep DOM and timer logic out of it. Each team has its own `teamPools`/`teamDecks`; `createGame` resolves `team.assignedPackId` (specific pack) or falls back to `settings.selectedPackIds` (shared packs). `createRematch` rebuilds decks from `teamPools`.
- `src/game/words.ts` — built-in word packs, defaults, team color palette, word deduplication. Word entries are `WordEntry { word, description?, example? }`. The 8 original built-in packs stay plain words on purpose (no details).
- `src/game/slangPacks.ts` — two detailed built-in packs (`alpha-slang`, `old-school`) with description/example; they are spread into `BUILTIN_PACKS`. Optional card details are for these plus custom/imported packs.
- `src/game/packs.ts` — custom pack validation and JSON import/export; editor lines use `Слово | Что это | Пример`, JSON words accept strings or `{ word, description?, example? }`.
- `src/game/storage.ts` — `localStorage` persistence under `alias:setup:v1` and `alias:custom-packs:v1`; teams store optional `assignedPackId`, and deleting a custom pack clears assignments to it. Bump/migrate keys if the stored shape changes.
- `src/ui/templates.ts` — all HTML templates; escape every user-provided string with `escapeHtml`.
- `src/ui/sound.ts` — Web Audio effects; no-op when sound is disabled.
- `src/main.ts` — event delegation, screen transitions, deadline-based timer, localStorage wiring.
- `src/styles/main.css` — single stylesheet and design tokens.
- `tests/` — Vitest coverage for engine rules and pack import/validation.

## Quirks

- `vite.config.ts` sets `base: '/alias/'` for the project Pages URL. Do not change it to `/` or hardcode root-absolute asset paths; let Vite rewrite assets and `%BASE_URL%`.
- Fonts are self-hosted via `@fontsource/comfortaa` and `@fontsource/nunito`; only `cyrillic-*` and `latin-*` subsets are imported in `src/main.ts` to keep the bundle small.
- Built-in words are Russian-only and UI copy is Russian; keep new words/UI text in Russian.
- Mobile layout rules live in `@media (max-width: 640px)` and the short-landscape block in `src/styles/main.css`: `.app--playing` hides the topbar, `.screen--playing` uses `100dvh` + `safe-area-inset`, controls sit at the bottom. Keep new screens usable on 390×844 without horizontal scroll.
- Active game state is intentionally not persisted; reload returns to the lobby.
- Deploy uses GitHub Actions Pages (`actions/deploy-pages`), not a `gh-pages` branch. Repository Pages source must be set to **GitHub Actions**.
