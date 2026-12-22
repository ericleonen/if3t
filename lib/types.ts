export type Block = { id: string; text: string; indent?: number };

export type Page = {
  id: string;
  title: string;
  blocks: Block[];
  /** sidebar order; lower comes first. Falls back to createdAt. */
  position?: number;
  createdAt: number;
  updatedAt: number;
};

export type Rating = "bad" | "ok" | "good";

export type CardState = {
  key: string;
  pageId: string;
  /** number of cues the user must produce, 1..maxLevel */
  level: number;
  ease: number;
  /** days */
  interval: number;
  due: number;
  reps: number;
  lapses: number;
  last?: Rating;
  reviewedAt?: number;
};

export type Theme = "system" | "light" | "dark";

export type Settings = {
  /** 0 = no limit */
  sessionSize: number;
  theme: Theme;
};

export type Snapshot = {
  version: 1;
  pages: Page[];
  cards: Record<string, CardState>;
  settings: Settings;
};

export const DEFAULT_SETTINGS: Settings = { sessionSize: 30, theme: "system" };
