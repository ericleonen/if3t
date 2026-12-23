"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { uid } from "./id";
import { useAccount, type AccountUser } from "./account";
import { CloudRepository, createRepository, GUEST_KEY, GUEST_LEGACY, LocalRepository, LOCAL_SESSION, type Repository, type SyncStatus } from "./repo";
import { normalizeSnapshot } from "./repo/local";
import { pagePos, positionBefore, sortPages } from "./pages";
import { seedSnapshot } from "./seed";
import { DEFAULT_SETTINGS, type CardState, type Page, type Settings, type Snapshot } from "./types";

type State = {
  ready: boolean;
  /** pages brought over from guest use on this device at sign-in */
  adopted: number;
  pages: Page[];
  cards: Record<string, CardState>;
  settings: Settings;
};

type Store = State & {
  sync: SyncStatus;
  /** pushes queued changes now; resolves true when nothing is left unsent */
  flushRemote(): Promise<boolean>;
  dismissAdopted(): void;
  /** pages in sidebar order */
  sorted: Page[];
  createPage(): Page;
  movePage(id: string, beforeId: string | null): void;
  updatePage(id: string, patch: Partial<Pick<Page, "title" | "blocks">>): void;
  deletePage(id: string): void;
  recordReview(state: CardState): void;
  updateSettings(patch: Partial<Settings>): void;
  exportSnapshot(): Snapshot;
  importSnapshot(raw: unknown): void;
  resetAll(): void;
};

const Ctx = createContext<Store | null>(null);

const SAVE_DELAY = 400;

/** Guest pages the person actually wrote in (untouched sample pages are left behind). */
async function adoptGuest(repo: Repository, remote: Snapshot | null): Promise<{ snap: Snapshot | null; adopted: number }> {
  const guest = await new LocalRepository(GUEST_KEY, GUEST_LEGACY).load();
  const mine = (guest?.pages ?? []).filter((p) => p.updatedAt > p.createdAt);
  if (!guest || !mine.length) return { snap: remote, adopted: 0 };

  const base = remote ?? { version: 1 as const, pages: [], cards: {}, settings: guest.settings };
  const pages = new Map(base.pages.map((p) => [p.id, p]));
  const cards = { ...base.cards };
  const ids = new Set(mine.map((p) => p.id));
  for (const p of mine) {
    const cur = pages.get(p.id);
    if (!cur || cur.updatedAt < p.updatedAt) {
      pages.set(p.id, p);
      await repo.savePage(p);
    }
  }
  const newer = Object.values(guest.cards).filter(
    (c) => ids.has(c.pageId) && (!cards[c.key] || (cards[c.key].reviewedAt ?? 0) < (c.reviewedAt ?? 0)),
  );
  newer.forEach((c) => (cards[c.key] = c));
  if (newer.length) await repo.saveCardStates(newer);
  if (!remote) await repo.saveSettings(base.settings);

  localStorage.removeItem(GUEST_KEY);
  GUEST_LEGACY.forEach((k) => localStorage.removeItem(k));
  return { snap: { version: 1, pages: [...pages.values()], cards, settings: base.settings }, adopted: mine.length };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const acct = useAccount();
  const key = acct.status === "user" ? `u:${acct.user!.id}` : acct.status;
  return (
    <StoreCore key={key} user={acct.status === "user" ? acct.user : null} waiting={acct.status === "loading"}>
      {children}
    </StoreCore>
  );
}

function StoreCore({ children, user, waiting }: { children: ReactNode; user: AccountUser | null; waiting: boolean }) {
  const repo = useMemo(
    () => createRepository(user ? { userId: user.id, mode: "cloud" } : LOCAL_SESSION),
    [user],
  );
  const [state, setState] = useState<State>({ ready: false, adopted: 0, pages: [], cards: {}, settings: DEFAULT_SETTINGS });
  const [sync, setSync] = useState<SyncStatus>("synced");
  useEffect(() => repo.onStatus?.(setSync), [repo]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const dirty = useRef(new Map<string, Page>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (waiting) return;
    let live = true;
    (async () => {
      let snap = await repo.load();
      let adopted = 0;
      if (repo instanceof CloudRepository) ({ snap, adopted } = await adoptGuest(repo, snap));
      if (!snap) {
        snap = seedSnapshot();
        await repo.replaceAll(snap);
      }
      if (live) setState({ ready: true, adopted, pages: snap.pages, cards: snap.cards, settings: snap.settings });
    })();
    return () => {
      live = false;
    };
  }, [repo, waiting]);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const pages = [...dirty.current.values()];
    dirty.current.clear();
    pages.forEach((p) => void repo.savePage(p));
  }, [repo]);

  const flushRemote = useCallback(async () => {
    flush();
    return repo.flush ? repo.flush() : true;
  }, [flush, repo]);

  const dismissAdopted = useCallback(() => setState((s) => ({ ...s, adopted: 0 })), []);

  useEffect(() => {
    const onHide = () => {
      flush();
      if (document.visibilityState === "hidden") void repo.flush?.({ keepalive: true });
    };
    window.addEventListener("beforeunload", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("beforeunload", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush, repo]);

  const markDirty = useCallback(
    (page: Page) => {
      dirty.current.set(page.id, page);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY);
    },
    [flush],
  );

  const createPage = useCallback(() => {
    const now = Date.now();
    const last = sortPages(stateRef.current.pages).at(-1);
    const page: Page = {
      id: uid(),
      title: "",
      blocks: [{ id: uid(), text: "" }],
      position: last ? pagePos(last) + 1024 : now,
      createdAt: now,
      updatedAt: now,
    };
    setState((s) => ({ ...s, pages: [...s.pages, page] }));
    void repo.savePage(page);
    return page;
  }, [repo]);

  const updatePage = useCallback<Store["updatePage"]>(
    (id, patch) => {
      const cur = stateRef.current.pages.find((p) => p.id === id);
      if (!cur) return;
      const next = { ...cur, ...patch, updatedAt: Date.now() };
      stateRef.current = { ...stateRef.current, pages: stateRef.current.pages.map((p) => (p.id === id ? next : p)) };
      setState(stateRef.current);
      markDirty(next);
    },
    [markDirty],
  );

  const movePage = useCallback(
    (id: string, beforeId: string | null) => {
      const others = sortPages(stateRef.current.pages).filter((p) => p.id !== id);
      const cur = stateRef.current.pages.find((p) => p.id === id);
      if (!cur || beforeId === id) return;
      const next = { ...cur, position: positionBefore(others, beforeId) };
      stateRef.current = { ...stateRef.current, pages: stateRef.current.pages.map((p) => (p.id === id ? next : p)) };
      setState(stateRef.current);
      dirty.current.delete(id);
      void repo.savePage(next);
    },
    [repo],
  );

  const deletePage = useCallback(
    (id: string) => {
      dirty.current.delete(id);
      const keys = Object.values(stateRef.current.cards)
        .filter((c) => c.pageId === id)
        .map((c) => c.key);
      setState((s) => {
        const cards = { ...s.cards };
        keys.forEach((k) => delete cards[k]);
        return { ...s, pages: s.pages.filter((p) => p.id !== id), cards };
      });
      void repo.deletePage(id);
      if (keys.length) void repo.deleteCardStates(keys);
    },
    [repo],
  );

  const recordReview = useCallback(
    (c: CardState) => {
      setState((s) => ({ ...s, cards: { ...s.cards, [c.key]: c } }));
      void repo.saveCardStates([c]);
    },
    [repo],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const settings = { ...stateRef.current.settings, ...patch };
      setState((s) => ({ ...s, settings }));
      void repo.saveSettings(settings);
    },
    [repo],
  );

  const exportSnapshot = useCallback((): Snapshot => {
    const s = stateRef.current;
    return { version: 1, pages: s.pages, cards: s.cards, settings: s.settings };
  }, []);

  const importSnapshot = useCallback(
    (raw: unknown) => {
      const snap = normalizeSnapshot(raw);
      dirty.current.clear();
      setState((s) => ({ ...s, ready: true, pages: snap.pages, cards: snap.cards, settings: snap.settings }));
      void repo.replaceAll(snap);
    },
    [repo],
  );

  const resetAll = useCallback(() => {
    const snap: Snapshot = { version: 1, pages: [], cards: {}, settings: DEFAULT_SETTINGS };
    dirty.current.clear();
    setState((s) => ({ ...s, ready: true, pages: snap.pages, cards: snap.cards, settings: snap.settings }));
    void repo.replaceAll(snap);
  }, [repo]);

  const value = useMemo<Store>(
    () => ({
      ...state,
      sync,
      flushRemote,
      dismissAdopted,
      sorted: sortPages(state.pages),
      createPage,
      movePage,
      updatePage,
      deletePage,
      recordReview,
      updateSettings,
      exportSnapshot,
      importSnapshot,
      resetAll,
    }),
    [state, sync, flushRemote, dismissAdopted, createPage, movePage, updatePage, deletePage, recordReview, updateSettings, exportSnapshot, importSnapshot, resetAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
