import { parseLine, type Kind } from "./parse";
import type { CardState, Page } from "./types";

/**
 * iff  (n cues): one card per cue — given that cue, recall the others.
 * then (n cues): one card per step j ≥ 1 — given cues [0, j), recall what follows.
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
};

export function collectCards(page: Page, sectionId?: string | null): Card[] {
  const cards: Card[] = [];
  const path = ["", "", ""];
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
      continue;
    }
    if (!inScope || p.error || !p.kind) continue;

    const n = p.parts.length;
    const crumbs = path.filter(Boolean);
    if (p.kind === "iff") {
      for (let i = 0; i < n; i++)
        cards.push({
          key: `${b.id}:i${i}`,
          pageId: page.id,
          blockId: b.id,
          kind: "iff",
          parts: p.parts,
          anchor: i,
          maxLevel: n - 1,
          path: crumbs,
        });
    } else {
      for (let j = 1; j < n; j++)
        cards.push({
          key: `${b.id}:t${j}`,
          pageId: page.id,
          blockId: b.id,
          kind: "then",
          parts: p.parts,
          anchor: j,
          maxLevel: n - j,
          path: crumbs,
        });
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
