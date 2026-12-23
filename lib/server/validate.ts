import "server-only";
import { LIMITS, type Op } from "../sync";
import { DEFAULT_SETTINGS, type Block, type CardState, type Page, type Settings } from "../types";

class Invalid extends Error {}
const fail = (m: string): never => {
  throw new Invalid(m);
};

const str = (v: unknown, max: number, what: string) =>
  typeof v === "string" && v.length <= max ? v : fail(`bad ${what}`);
const num = (v: unknown, what: string) => (typeof v === "number" && Number.isFinite(v) ? v : fail(`bad ${what}`));
const optNum = (v: unknown, what: string) => (v === undefined || v === null ? undefined : num(v, what));
const id = (v: unknown) => (str(v, LIMITS.id, "id") || fail("empty id"));

function block(v: unknown): Block {
  const b = (v ?? {}) as Record<string, unknown>;
  const out: Block = { id: id(b.id), text: str(b.text, LIMITS.text, "text") };
  if (b.indent !== undefined && b.indent !== 0) {
    const n = num(b.indent, "indent");
    if (!Number.isInteger(n) || n < 0 || n > 64) fail("bad indent");
    out.indent = n;
  }
  return out;
}

export function page(v: unknown): Page {
  const p = (v ?? {}) as Record<string, unknown>;
  if (!Array.isArray(p.blocks) || p.blocks.length > LIMITS.blocks) fail("bad blocks");
  return {
    id: id(p.id),
    title: str(p.title ?? "", LIMITS.title, "title"),
    blocks: (p.blocks as unknown[]).map(block),
    position: optNum(p.position, "position"),
    createdAt: num(p.createdAt, "createdAt"),
    updatedAt: num(p.updatedAt, "updatedAt"),
  };
}

const RATINGS = new Set(["bad", "ok", "good"]);

export function card(v: unknown): CardState {
  const c = (v ?? {}) as Record<string, unknown>;
  const out: CardState = {
    key: str(c.key, 200, "card key") || fail("empty key"),
    pageId: id(c.pageId),
    level: num(c.level, "level"),
    ease: num(c.ease, "ease"),
    interval: num(c.interval, "interval"),
    due: num(c.due, "due"),
    reps: num(c.reps, "reps"),
    lapses: num(c.lapses, "lapses"),
  };
  if (c.last !== undefined) out.last = RATINGS.has(c.last as string) ? (c.last as CardState["last"]) : fail("bad rating");
  const r = optNum(c.reviewedAt, "reviewedAt");
  if (r !== undefined) out.reviewedAt = r;
  return out;
}

export function settings(v: unknown): Settings {
  const s = (v ?? {}) as Record<string, unknown>;
  const size = num(s.sessionSize ?? DEFAULT_SETTINGS.sessionSize, "sessionSize");
  const theme = s.theme ?? DEFAULT_SETTINGS.theme;
  if (theme !== "system" && theme !== "light" && theme !== "dark") fail("bad theme");
  return { sessionSize: Math.max(0, Math.min(1000, Math.round(size))), theme: theme as Settings["theme"] };
}

export function ops(v: unknown): Op[] {
  const body = (v ?? {}) as { ops?: unknown };
  if (!Array.isArray(body.ops) || body.ops.length > 500) fail("bad ops");
  return (body.ops as Record<string, unknown>[]).map((o): Op => {
    switch (o?.t) {
      case "page":
        return { t: "page", page: page(o.page) };
      case "deletePage":
        return { t: "deletePage", id: id(o.id) };
      case "cards":
        if (!Array.isArray(o.states) || o.states.length > LIMITS.cardsPerOp) fail("bad cards");
        return { t: "cards", states: (o.states as unknown[]).map(card) };
      case "deleteCards":
        if (!Array.isArray(o.keys) || o.keys.length > LIMITS.cardsPerOp) fail("bad keys");
        return { t: "deleteCards", keys: (o.keys as unknown[]).map((k) => str(k, 200, "card key")) };
      case "settings":
        return { t: "settings", settings: settings(o.settings) };
      case "clear":
        return { t: "clear" };
      default:
        return fail("unknown op");
    }
  });
}

export { Invalid };
