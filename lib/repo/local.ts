import { DEFAULT_SETTINGS, type CardState, type Page, type Settings, type Snapshot } from "../types";
import type { Repository } from "./types";

export function normalizeSnapshot(raw: unknown): Snapshot {
  const r = (raw ?? {}) as Partial<Snapshot>;
  return {
    version: 1,
    pages: Array.isArray(r.pages) ? r.pages : [],
    cards: r.cards && typeof r.cards === "object" ? r.cards : {},
    settings: { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) },
  };
}

export class LocalRepository implements Repository {
  constructor(
    private key: string,
    private legacyKeys: string[] = [],
  ) {}

  private read(): Snapshot | null {
    try {
      let raw = localStorage.getItem(this.key);
      if (!raw) {
        for (const k of this.legacyKeys) {
          raw = localStorage.getItem(k);
          if (raw) {
            localStorage.setItem(this.key, raw);
            break;
          }
        }
      }
      return raw ? normalizeSnapshot(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  private mutate(fn: (s: Snapshot) => void) {
    const s = this.read() ?? normalizeSnapshot(null);
    fn(s);
    localStorage.setItem(this.key, JSON.stringify(s));
  }

  async load() {
    return this.read();
  }

  async savePage(page: Page) {
    this.mutate((s) => {
      const i = s.pages.findIndex((p) => p.id === page.id);
      if (i < 0) s.pages.push(page);
      else s.pages[i] = page;
    });
  }

  async deletePage(id: string) {
    this.mutate((s) => {
      s.pages = s.pages.filter((p) => p.id !== id);
    });
  }

  async saveCardStates(states: CardState[]) {
    this.mutate((s) => {
      for (const c of states) s.cards[c.key] = c;
    });
  }

  async deleteCardStates(keys: string[]) {
    this.mutate((s) => {
      for (const k of keys) delete s.cards[k];
    });
  }

  async saveSettings(settings: Settings) {
    this.mutate((s) => {
      s.settings = settings;
    });
  }

  async replaceAll(snapshot: Snapshot) {
    localStorage.setItem(this.key, JSON.stringify(snapshot));
  }
}
