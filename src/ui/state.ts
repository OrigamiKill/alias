import type { GameState, SetupState, View, WordPack } from '../game/types';

export type PackMessage = {
  text: string;
  tone: 'error' | 'success' | 'info';
};

export type PackEditorState = {
  packId: string | null;
};

export type AppState = {
  view: View;
  setup: SetupState;
  customPacks: WordPack[];
  game: GameState | null;
  timeLeftMs: number;
  modal: 'packs' | null;
  packEditor: PackEditorState | null;
  packMessage: PackMessage | null;
};
