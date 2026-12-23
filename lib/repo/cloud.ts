import type { Op, RemoteSnapshot } from "../sync";
import { DEFAULT_SETTINGS, type CardState, type Page, type Settings, type Snapshot } from "../types";
import { LocalRepository, normalizeSnapshot } from "./local";
import type { Repository, SyncStatus } from "./types";

type Item = { n: number; op: Op };

const MAX_REQUEST = 900_000;
const CARD_CHUNK = 1_000;

/**
 * Keeps a full copy in localStorage (instant loads, offline use) and sends every change
 * to /api/data through a persistent outbox, so edits made offline or during a failed
 * request are retried until the server has them.
 */
export class CloudRepository implements Repository {
  private cache: LocalRepository;
  private outboxKey: string;
  private seq = 0;
  private sending = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private backoff = 0;
  private status: SyncStatus = "synced";
  private listeners = new Set<(s: SyncStatus) => void>();

  constructor(private userId: string) {
    this.cache = new LocalRepository(CloudRepository.cacheKey(userId));
    this.outboxKey = CloudRepository.outboxKey(userId);
    this.seq = this.items().reduce((m, i) => Math.max(m, i.n), 0);
    if (typeof window !== "undefined") window.addEventListener("online", () => void this.flush());
  }

  static cacheKey = (id: string) => `if3t:v1:user:${id}`;
  static outboxKey = (id: string) => `if3t:outbox:${id}`;

  /* ---------- status ---------- */

  onStatus(fn: (s: SyncStatus) => void) {
    this.listeners.add(fn);
    fn(this.status);
    return () => void this.listeners.delete(fn);
  }

  private set(s: SyncStatus) {
    if (s === this.status) return;
    this.status = s;
    this.listeners.forEach((f) => f(s));
  }

  pending() {
    return this.items().length;
  }

  /* ---------- outbox ---------- */

  private items(): Item[] {
    try {
      return JSON.parse(localStorage.getItem(this.outboxKey) ?? "[]") as Item[];
    } catch {
      return [];
    }
  }

  private write(items: Item[]) {
    if (items.length) localStorage.setItem(this.outboxKey, JSON.stringify(items));
    else localStorage.removeItem(this.outboxKey);
  }

  private enqueue(...ops: Op[]) {
    let items = this.items();
    for (const op of ops) {
      // Only the newest version of a page matters, unless a clear sits between them.
      if (op.t === "page") {
        const lastClear = items.map((i) => i.op.t).lastIndexOf("clear");
        items = items.filter((i, k) => k <= lastClear || !(i.op.t === "page" && i.op.page.id === op.page.id));
      }
      if (op.t === "settings") items = items.filter((i) => i.op.t !== "settings");
      items.push({ n: ++this.seq, op });
    }
    this.write(items);
    this.schedule(0);
  }

  private schedule(ms: number) {
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      this.retry = null;
      void this.flush();
    }, ms);
  }

  /** Sends everything queued. Resolves true when the outbox is empty. */
  async flush(opts: { keepalive?: boolean } = {}): Promise<boolean> {
    if (this.sending) return false;
    this.sending = true;
    try {
      for (;;) {
        const items = this.items();
        if (!items.length) {
          this.backoff = 0;
          this.set("synced");
          return true;
        }
        this.set("saving");
        const batch: Item[] = [];
        let size = 0;
        for (const it of items) {
          const len = JSON.stringify(it.op).length;
          if (batch.length && size + len > MAX_REQUEST) break;
          batch.push(it);
          size += len;
        }
        const body = JSON.stringify({ ops: batch.map((b) => b.op) });
        let res: Response;
        try {
          res = await fetch("/api/data", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            keepalive: !!opts.keepalive && body.length < 60_000,
          });
        } catch {
          this.fail("offline");
          return false;
        }
        if (res.status === 401) {
          this.set("signed-out");
          return false;
        }
        if (res.status === 400 || res.status === 413) {
          // The server will never accept these; drop them rather than retry forever.
          console.error("[sync] rejected", res.status, await res.text().catch(() => ""));
        } else if (!res.ok) {
          this.fail("error");
          return false;
        }
        const sent = new Set(batch.map((b) => b.n));
        this.write(this.items().filter((i) => !sent.has(i.n)));
      }
    } finally {
      this.sending = false;
    }
  }

  private fail(s: SyncStatus) {
    this.set(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : s);
    this.backoff = Math.min(60_000, this.backoff ? this.backoff * 2 : 2_000);
    this.schedule(this.backoff);
  }

  /* ---------- Repository ---------- */

  /** null means the account has never been set up (no settings row, no pages). */
  async load(): Promise<Snapshot | null> {
    await this.flush();
    let remote: RemoteSnapshot | null = null;
    try {
      const res = await fetch("/api/data", { cache: "no-store" });
      if (res.status === 401) this.set("signed-out");
      else if (res.ok) remote = (await res.json()) as RemoteSnapshot;
    } catch {
      /* offline: fall back to the cache */
    }
    if (!remote) {
      if (this.status === "synced") this.set(navigator.onLine ? "error" : "offline");
      return this.cache.load();
    }
    if (!remote.settings && !remote.pages.length) {
      return this.items().length ? this.cache.load() : null;
    }
    const snap = applyPending(
      normalizeSnapshot({ version: 1, pages: remote.pages, cards: remote.cards, settings: remote.settings ?? DEFAULT_SETTINGS }),
      this.items().map((i) => i.op),
    );
    await this.cache.replaceAll(snap);
    return snap;
  }

  async savePage(page: Page) {
    await this.cache.savePage(page);
    this.enqueue({ t: "page", page });
  }

  async deletePage(id: string) {
    await this.cache.deletePage(id);
    this.enqueue({ t: "deletePage", id });
  }

  async saveCardStates(states: CardState[]) {
    await this.cache.saveCardStates(states);
    for (let i = 0; i < states.length; i += CARD_CHUNK) this.enqueue({ t: "cards", states: states.slice(i, i + CARD_CHUNK) });
  }

  async deleteCardStates(keys: string[]) {
    await this.cache.deleteCardStates(keys);
    for (let i = 0; i < keys.length; i += CARD_CHUNK) this.enqueue({ t: "deleteCards", keys: keys.slice(i, i + CARD_CHUNK) });
  }

  async saveSettings(settings: Settings) {
    await this.cache.saveSettings(settings);
    this.enqueue({ t: "settings", settings });
  }

  async replaceAll(snap: Snapshot) {
    await this.cache.replaceAll(snap);
    const cards = Object.values(snap.cards);
    const ops: Op[] = [{ t: "clear" }, ...snap.pages.map((page): Op => ({ t: "page", page }))];
    for (let i = 0; i < cards.length; i += CARD_CHUNK) ops.push({ t: "cards", states: cards.slice(i, i + CARD_CHUNK) });
    ops.push({ t: "settings", settings: snap.settings });
    this.write([]);
    this.enqueue(...ops);
  }

  /** Forget this account's data on this device (used on sign-out). */
  forget() {
    localStorage.removeItem(CloudRepository.cacheKey(this.userId));
    localStorage.removeItem(this.outboxKey);
  }
}

/** Lays not-yet-sent local changes over what the server returned. */
function applyPending(snap: Snapshot, ops: Op[]): Snapshot {
  const pages = new Map(snap.pages.map((p) => [p.id, p]));
  const cards = { ...snap.cards };
  let settings = snap.settings;
  for (const op of ops) {
    if (op.t === "page") pages.set(op.page.id, op.page);
    else if (op.t === "deletePage") {
      pages.delete(op.id);
      for (const k of Object.keys(cards)) if (cards[k].pageId === op.id) delete cards[k];
    } else if (op.t === "cards") for (const c of op.states) cards[c.key] = c;
    else if (op.t === "deleteCards") for (const k of op.keys) delete cards[k];
    else if (op.t === "settings") settings = op.settings;
    else if (op.t === "clear") {
      pages.clear();
      for (const k of Object.keys(cards)) delete cards[k];
    }
  }
  return { version: 1, pages: [...pages.values()], cards, settings };
}
