import type { CardState, Page, Settings, Snapshot } from "../types";

/**
 * Persistence boundary. Everything above this is storage-agnostic.
 * A cloud implementation (Supabase, Postgres via API routes, etc.) only needs to
 * implement these methods for the signed-in user.
 */
export interface Repository {
  /** null when there is no data yet (first visit) */
  load(): Promise<Snapshot | null>;
  savePage(page: Page): Promise<void>;
  deletePage(id: string): Promise<void>;
  saveCardStates(states: CardState[]): Promise<void>;
  deleteCardStates(keys: string[]): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  replaceAll(snapshot: Snapshot): Promise<void>;
}

export type Session = { userId: string; mode: "local" | "cloud" };
