"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { uid } from "./id";
import { createRepository } from "./repo";
import { normalizeSnapshot } from "./repo/local";
import { pagePos, positionBefore, sortPages } from "./pages";
import { seedSnapshot } from "./seed";
import { DEFAULT_SETTINGS, type CardState, type Page, type Settings, type Snapshot } from "./types";

type State = {
  ready: boolean;
  pages: Page[];
  cards: Record<string, CardState>;
  settings: Settings;
};

type Store = State & {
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

export function StoreProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => createRepository(), []);
  const [state, setState] = useState<State>({ ready: false, pages: [], cards: {}, settings: DEFAULT_SETTINGS });
  const stateRef = useRef(state);
  stateRef.current = state;

  const dirty = useRef(new Map<string, Page>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      let snap = await repo.load();
      if (!snap) {
        snap = seedSnapshot();
        await repo.replaceAll(snap);
      }
      if (live) setState({ ready: true, pages: snap.pages, cards: snap.cards, settings: snap.settings });
    })();
    return () => {
      live = false;
    };
  }, [repo]);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const pages = [...dirty.current.values()];
    dirty.current.clear();
    pages.forEach((p) => void repo.savePage(p));
  }, [repo]);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener("beforeunload", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("beforeunload", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush]);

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
      setState({ ready: true, pages: snap.pages, cards: snap.cards, settings: snap.settings });
      void repo.replaceAll(snap);
    },
    [repo],
  );

  const resetAll = useCallback(() => {
    const snap: Snapshot = { version: 1, pages: [], cards: {}, settings: DEFAULT_SETTINGS };
    dirty.current.clear();
    setState({ ready: true, ...snap });
    void repo.replaceAll(snap);
  }, [repo]);

  const value = useMemo<Store>(
    () => ({
      ...state,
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
    [state, createPage, movePage, updatePage, deletePage, recordReview, updateSettings, exportSnapshot, importSnapshot, resetAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}
