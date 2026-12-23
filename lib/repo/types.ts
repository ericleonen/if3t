import type { CardState, Page, Settings, Snapshot } from "../types";

export type SyncStatus = "synced" | "saving" | "offline" | "error" | "signed-out";

/**
 * Persistence boundary. Everything above this is storage-agnostic.
 * LocalRepository keeps data in this browser; CloudRepository syncs it to the signed-in account.
 */
export interface Repository {
  /** null when there is no data yet (first visit / new account) */
  load(): Promise<Snapshot | null>;
  savePage(page: Page): Promise<void>;
  deletePage(id: string): Promise<void>;
  saveCardStates(states: CardState[]): Promise<void>;
  deleteCardStates(keys: string[]): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  replaceAll(snapshot: Snapshot): Promise<void>;
  onStatus?(fn: (s: SyncStatus) => void): () => void;
  flush?(opts?: { keepalive?: boolean }): Promise<boolean>;
}

export type Session = { userId: string; mode: "local" | "cloud" };
