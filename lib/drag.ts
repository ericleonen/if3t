"use client";

import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from "react";

export type DragOptions = {
  /** Items in order; each carries data-id. */
  getEls(): HTMLElement[];
  /** Ids that travel together with `id` (contiguous, in order). */
  group(id: string): string[];
  /** Insert the group before `beforeId`, or at the end when null. */
  onDrop(ids: string[], beforeId: string | null): void;
  onStart?(): void;
  /** Scrolling element to auto-scroll; window when omitted or null. */
  scroller?(): HTMLElement | null;
  /** Element whose horizontal extent the drop line spans. */
  lane?(): HTMLElement | null;
};

/**
 * "handle": drag starts after a few pixels of movement (mouse or touch).
 * "press":  mouse drags after a few pixels; touch needs a short hold so scrolling still works.
 */
export type DragMode = "handle" | "press";

const EDGE = 56;

export function useDragList(options: DragOptions) {
  const O = useRef(options);
  O.current = options;

  return useCallback((e: ReactPointerEvent<HTMLElement>, id: string, mode: DragMode) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (mode === "handle") e.preventDefault();

    const pid = e.pointerId;
    const touch = e.pointerType !== "mouse";
    const sx = e.clientX;
    const sy = e.clientY;
    let x = sx;
    let y = sy;
    let started = false;
    let ids: string[] = [];
    let moving: HTMLElement[] = [];
    let ghost: HTMLElement | null = null;
    let line: HTMLElement | null = null;
    let offX = 0;
    let offY = 0;
    let beforeId: string | null | undefined;
    let raf = 0;
    let hold: ReturnType<typeof setTimeout> | undefined;

    const update = () => {
      if (!ghost || !line) return;
      ghost.style.transform = `translate(${x - offX}px, ${y - offY}px)`;
      const els = O.current.getEls().filter((el) => !ids.includes(el.dataset.id ?? ""));
      let lineY: number | null = null;
      beforeId = null;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (y < r.top + r.height / 2) {
          beforeId = el.dataset.id ?? null;
          lineY = r.top;
          break;
        }
      }
      if (lineY === null) {
        const last = els[els.length - 1];
        lineY = last ? last.getBoundingClientRect().bottom : y;
      }
      const lane = (O.current.lane?.() ?? moving[0]?.parentElement)?.getBoundingClientRect();
      if (lane) {
        line.style.left = `${lane.left}px`;
        line.style.width = `${lane.width}px`;
      }
      line.style.transform = `translateY(${lineY - 1}px)`;
    };

    const scroll = () => {
      raf = requestAnimationFrame(scroll);
      const sc = O.current.scroller?.() ?? null;
      const top = sc ? sc.getBoundingClientRect().top : 0;
      const bottom = sc ? sc.getBoundingClientRect().bottom : window.innerHeight;
      let dy = 0;
      if (y < top + EDGE) dy = -Math.ceil((top + EDGE - y) / 4);
      else if (y > bottom - EDGE) dy = Math.ceil((y - (bottom - EDGE)) / 4);
      if (!dy) return;
      if (sc) sc.scrollTop += dy;
      else window.scrollBy(0, dy);
      update();
    };

    const start = () => {
      started = true;
      O.current.onStart?.();
      ids = O.current.group(id);
      moving = O.current.getEls().filter((el) => ids.includes(el.dataset.id ?? ""));
      if (!moving.length) return cleanup();
      moving.forEach((el) => el.classList.add("is-dragging"));
      document.body.classList.add("dragging");

      const src = moving[0];
      const r = src.getBoundingClientRect();
      offX = Math.min(Math.max(sx - r.left, 0), 40);
      offY = sy - r.top;
      ghost = document.createElement("div");
      ghost.className = "drag-ghost";
      ghost.style.width = `${Math.min(r.width, 560)}px`;
      const clone = src.cloneNode(true) as HTMLElement;
      clone.classList.remove("is-dragging", "active");
      clone.removeAttribute("id");
      ghost.appendChild(clone);
      if (moving.length > 1) {
        const badge = document.createElement("span");
        badge.className = "drag-count";
        badge.textContent = `+${moving.length - 1}`;
        ghost.appendChild(badge);
      }
      ghost.setAttribute("aria-hidden", "true");
      line = document.createElement("div");
      line.className = "drop-line";
      line.setAttribute("aria-hidden", "true");
      document.body.append(ghost, line);
      if (touch) navigator.vibrate?.(8);
      update();
      raf = requestAnimationFrame(scroll);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      x = ev.clientX;
      y = ev.clientY;
      if (!started) {
        const d = Math.hypot(x - sx, y - sy);
        if (mode === "press" && touch) {
          if (d > 8) cleanup();
        } else if (d > 4) start();
        return;
      }
      ev.preventDefault();
      update();
    };

    const blockTouchScroll = (ev: TouchEvent) => {
      if (started) ev.preventDefault();
    };

    const swallowClick = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
    };

    const cleanup = () => {
      clearTimeout(hold);
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("touchmove", blockTouchScroll);
      ghost?.remove();
      line?.remove();
      moving.forEach((el) => el.classList.remove("is-dragging"));
      document.body.classList.remove("dragging");
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      const drop = started && beforeId !== undefined;
      const wasStarted = started;
      cleanup();
      if (wasStarted) {
        window.addEventListener("click", swallowClick, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", swallowClick, true), 0);
      }
      if (drop) O.current.onDrop(ids, beforeId ?? null);
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === pid) cleanup();
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && started) {
        ev.preventDefault();
        ev.stopPropagation();
        cleanup();
      }
    };

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("touchmove", blockTouchScroll, { passive: false });
    if (mode === "press" && touch) hold = setTimeout(start, 300);
  }, []);
}

/** Moves the ids (kept in list order) to just before beforeId, or to the end. */
export function reorder<T extends { id: string }>(list: T[], ids: string[], beforeId: string | null): T[] {
  const set = new Set(ids);
  const moved = list.filter((x) => set.has(x.id));
  const rest = list.filter((x) => !set.has(x.id));
  let at = beforeId ? rest.findIndex((x) => x.id === beforeId) : rest.length;
  if (at < 0) at = rest.length;
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)];
}
