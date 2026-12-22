import { normalizeArrows, parseLine, type Kind } from "./parse";
import type { CardState, Page } from "./types";

/**
 * iff  (n cues): one card per cue — given that cue, recall the others.
 * then (n cues): one card per step j ≥ 1 — given cues [0, j), recall what follows.
 * A line nested under another shows its ancestors as context.
 * A line starting with an arrow uses its parent line as the first cue:
 *   "⇔ C" under P is the iff {P, C} (both ways); "⇒ C" under P is the chain P ⇒ C (forward only).
 * `level` (stored in CardState) is how many cues must be produced; it grows with good ratings.
 */
export type Card = {
  key: string;
  pageId: string;
  blockId: string;
  kind: Kind;
  parts: string[];
  anchor: number;
  maxLevel: number;
  path: string[];
  context: string[];
};

export function collectCards(page: Page, sectionId?: string | null): Card[] {
  const cards: Card[] = [];
  const path = ["", "", ""];
  const stack: string[] = [];
  let inScope = !sectionId;
  let scopeLevel = 0;

  for (const b of page.blocks) {
    const p = parseLine(b.text);
    if (p.type === "heading") {
      if (sectionId) {
        if (b.id === sectionId) {
          inScope = true;
          scopeLevel = p.level;
        } else if (inScope && p.level <= scopeLevel) {
          break;
        }
      }
      path[p.level - 1] = p.text;
      for (let l = p.level; l < 3; l++) path[l] = "";
      stack.length = 0;
      continue;
    }

    const depth = Math.min(b.indent ?? 0, stack.length);
    stack.length = depth;
    const ancestors = stack.filter(Boolean);
    stack[depth] = normalizeArrows(b.text).text.trim();

    if (!inScope || p.error || !p.kind) continue;

    let parts = p.parts;
    let context = ancestors;
    if (p.lead) {
      if (!ancestors.length) continue;
      parts = [ancestors[ancestors.length - 1].replace(/^[⇔⇒]\s*/, ""), ...p.parts];
      context = ancestors.slice(0, -1);
    }

    const n = parts.length;
    const base = { pageId: page.id, blockId: b.id, parts, path: path.filter(Boolean), context };
    if (p.kind === "iff") {
      for (let i = 0; i < n; i++) cards.push({ ...base, key: `${b.id}:i${i}`, kind: "iff", anchor: i, maxLevel: n - 1 });
    } else {
      for (let j = 1; j < n; j++) cards.push({ ...base, key: `${b.id}:t${j}`, kind: "then", anchor: j, maxLevel: n - j });
    }
  }
  return cards;
}

export function countDue(cards: Card[], states: Record<string, CardState>, now = Date.now()) {
  let n = 0;
  for (const c of cards) {
    const s = states[c.key];
    if (!s || s.due <= now) n++;
  }
  return n;
}

export function sectionTitle(page: Page, sectionId?: string | null) {
  if (!sectionId) return null;
  const b = page.blocks.find((x) => x.id === sectionId);
  if (!b) return null;
  const p = parseLine(b.text);
  return p.type === "heading" ? p.text : null;
}
