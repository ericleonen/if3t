import { isHeading } from "./parse";
import type { Block } from "./types";

export const indentOf = (b: Block | undefined) => (b && !isHeading(b.text) ? (b.indent ?? 0) : 0);

/** Deepest indent allowed for a line placed right after `prev`. */
export function maxIndentAfter(prev: Block | undefined) {
  if (!prev || isHeading(prev.text)) return 0;
  return indentOf(prev) + 1;
}

/** A line may sit at most one level deeper than the line above it; headings reset to 0. */
export function normalizeIndents(list: Block[]): Block[] {
  let changed = false;
  let max = 0;
  const out = list.map((b) => {
    if (isHeading(b.text)) {
      max = 0;
      if (b.indent) {
        changed = true;
        return { id: b.id, text: b.text };
      }
      return b;
    }
    const want = Math.max(0, Math.min(b.indent ?? 0, max));
    max = want + 1;
    if (want !== (b.indent ?? 0)) {
      changed = true;
      return want ? { ...b, indent: want } : { id: b.id, text: b.text };
    }
    return b;
  });
  return changed ? out : list;
}

/** The line and everything nested under it. */
export function subtree(list: Block[], id: string): string[] {
  const at = list.findIndex((b) => b.id === id);
  if (at < 0) return [];
  const base = indentOf(list[at]);
  const ids = [id];
  for (let i = at + 1; i < list.length; i++) {
    if (isHeading(list[i].text) || indentOf(list[i]) <= base) break;
    ids.push(list[i].id);
  }
  return ids;
}

/** Shifts every block in ids by delta levels (never below 0). */
export function shiftIndent(list: Block[], ids: string[], delta: number): Block[] {
  if (!delta) return list;
  const set = new Set(ids);
  return list.map((b) => {
    if (!set.has(b.id) || isHeading(b.text)) return b;
    const n = Math.max(0, indentOf(b) + delta);
    return n ? { ...b, indent: n } : { id: b.id, text: b.text };
  });
}

/** After moving a group, keep its shape but make its root fit where it landed. */
export function rebase(list: Block[], ids: string[], rootIndent: number): Block[] {
  const at = list.findIndex((b) => b.id === ids[0]);
  if (at < 0 || isHeading(list[at].text)) return list;
  const allowed = maxIndentAfter(list[at - 1]);
  const root = Math.min(rootIndent, allowed);
  return shiftIndent(list, ids, root - indentOf(list[at]));
}

/** Leading whitespace → relative indent levels (tab or two spaces per level). */
export function leadingLevels(raw: string) {
  const ws = /^[\t ]*/.exec(raw)?.[0] ?? "";
  let cols = 0;
  for (const ch of ws) cols += ch === "\t" ? 2 : 1;
  return Math.floor(cols / 2);
}
