import type { Card } from "./cards";
import type { CardState, Rating } from "./types";

export const DAY = 86_400_000;
const MIN_EASE = 1.3;
const MAX_EASE = 3.0;

export function freshState(card: Card): CardState {
  return {
    key: card.key,
    pageId: card.pageId,
    level: 1,
    ease: 2.3,
    interval: 0,
    due: 0,
    reps: 0,
    lapses: 0,
  };
}

export function schedule(prev: CardState, rating: Rating, maxLevel: number, now = Date.now()): CardState {
  const s: CardState = { ...prev, reps: prev.reps + 1, last: rating, reviewedAt: now };
  s.level = Math.min(Math.max(1, s.level), maxLevel);

  if (rating === "bad") {
    s.lapses += 1;
    s.ease = Math.max(MIN_EASE, s.ease - 0.2);
    s.interval = 0;
    s.level = Math.max(1, s.level - 1);
    s.due = now + 10 * 60_000;
    return s;
  }

  if (rating === "ok") {
    s.ease = Math.max(MIN_EASE, s.ease - 0.05);
    s.interval = s.interval < 1 ? 1 : s.interval * 1.2;
  } else {
    s.ease = Math.min(MAX_EASE, s.ease + 0.05);
    if (s.level < maxLevel) {
      // Harder prompt next time; hold the interval rather than stretch it.
      s.level += 1;
      s.interval = Math.max(1, s.interval);
    } else {
      s.interval = s.interval < 1 ? 2 : s.interval * s.ease;
    }
  }
  s.due = now + s.interval * DAY;
  return s;
}

function priority(card: Card, states: Record<string, CardState>, now: number) {
  const s = states[card.key];
  const jitter = Math.random() * 0.35;
  if (!s) return 1 + jitter;
  const span = Math.max(s.interval, 0.5) * DAY;
  if (s.due <= now) return 2 + (now - s.due) / span + jitter;
  return -(s.due - now) / span + jitter;
}

/** Due first (most overdue first), then new, then the rest; a little noise; no two siblings in a row. */
export function buildQueue(cards: Card[], states: Record<string, CardState>, limit = 0, now = Date.now()): Card[] {
  const scored = cards.map((c) => ({ c, p: priority(c, states, now) }));
  scored.sort((a, b) => b.p - a.p);
  let list = scored.map((x) => x.c);
  if (limit > 0) list = list.slice(0, limit);
  return spreadSiblings(list);
}

export function spreadSiblings(list: Card[]): Card[] {
  const out = [...list];
  for (let i = 1; i < out.length; i++) {
    if (out[i].blockId !== out[i - 1].blockId) continue;
    const j = out.findIndex((c, k) => k > i && c.blockId !== out[i - 1].blockId);
    if (j < 0) break;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
