import type { Page } from "./types";

export const pagePos = (p: Page) => p.position ?? p.createdAt;

export function sortPages(pages: Page[]) {
  return [...pages].sort((a, b) => pagePos(a) - pagePos(b));
}

/** Position that places a page right before `beforeId` (or last), given the other pages in order. */
export function positionBefore(others: Page[], beforeId: string | null) {
  const i = beforeId ? others.findIndex((p) => p.id === beforeId) : -1;
  const at = i < 0 ? others.length : i;
  const prev = others[at - 1];
  const next = others[at];
  if (prev && next) return (pagePos(prev) + pagePos(next)) / 2;
  if (prev) return pagePos(prev) + 1024;
  if (next) return pagePos(next) - 1024;
  return Date.now();
}
