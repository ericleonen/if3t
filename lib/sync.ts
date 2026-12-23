import type { CardState, Page, Settings } from "./types";

/** Operations the browser queues and the server applies, in order. */
export type Op =
  | { t: "page"; page: Page }
  | { t: "deletePage"; id: string }
  | { t: "cards"; states: CardState[] }
  | { t: "deleteCards"; keys: string[] }
  | { t: "settings"; settings: Settings }
  /** wipes the account's pages and cards (first step of an import or erase) */
  | { t: "clear" };

export type RemoteSnapshot = {
  pages: Page[];
  cards: Record<string, CardState>;
  settings: Settings | null;
};

export const LIMITS = {
  body: 3_500_000,
  id: 80,
  title: 500,
  blocks: 5_000,
  text: 20_000,
  cardsPerOp: 5_000,
};
