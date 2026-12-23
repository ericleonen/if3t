import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/server/db";
import { cardStates, pages, userSettings } from "@/lib/server/schema";
import { currentUser, json } from "@/lib/server/session";
import { Invalid, ops as parseOps } from "@/lib/server/validate";
import { LIMITS, type RemoteSnapshot } from "@/lib/sync";
import type { CardState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await currentUser(req.headers);
  if (!user) return json({ error: "Not signed in" }, 401);
  const db = getDb();
  const [ps, cs, st] = await Promise.all([
    db.select().from(pages).where(eq(pages.userId, user.id)),
    db.select().from(cardStates).where(eq(cardStates.userId, user.id)),
    db.select().from(userSettings).where(eq(userSettings.userId, user.id)),
  ]);
  const cards: Record<string, CardState> = {};
  for (const c of cs) cards[c.key] = c.state;
  const body: RemoteSnapshot = {
    pages: ps.map((p) => ({
      id: p.id,
      title: p.title,
      blocks: p.blocks,
      position: p.position ?? undefined,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
    cards,
    settings: st[0]?.settings ?? null,
  };
  return json(body);
}

export async function POST(req: Request) {
  const user = await currentUser(req.headers);
  if (!user) return json({ error: "Not signed in" }, 401);
  const raw = await req.text();
  if (raw.length > LIMITS.body) return json({ error: "Too large" }, 413);

  let list;
  try {
    list = parseOps(JSON.parse(raw));
  } catch (e) {
    return json({ error: e instanceof Invalid ? e.message : "Bad JSON" }, 400);
  }

  const uid = user.id;
  const now = Date.now();
  await getDb().transaction(async (tx) => {
    for (const op of list) {
      switch (op.t) {
        case "page": {
          const p = op.page;
          // A write only lands if it is at least as new as what is stored (last edit wins).
          await tx
            .insert(pages)
            .values({ userId: uid, id: p.id, title: p.title, blocks: p.blocks, position: p.position ?? null, createdAt: p.createdAt, updatedAt: p.updatedAt })
            .onConflictDoUpdate({
              target: [pages.userId, pages.id],
              set: {
                title: sql`excluded.title`,
                blocks: sql`excluded.blocks`,
                position: sql`excluded.position`,
                updatedAt: sql`excluded.updated_at`,
              },
              setWhere: sql`excluded.updated_at >= ${pages.updatedAt}`,
            });
          break;
        }
        case "deletePage":
          await tx.delete(pages).where(and(eq(pages.userId, uid), eq(pages.id, op.id)));
          await tx.delete(cardStates).where(and(eq(cardStates.userId, uid), eq(cardStates.pageId, op.id)));
          break;
        case "cards": {
          // one row per key, or Postgres refuses to update the same row twice
          const latest = [...new Map(op.states.map((c) => [c.key, c])).values()];
          if (!latest.length) break;
          await tx
            .insert(cardStates)
            .values(latest.map((c) => ({ userId: uid, key: c.key, pageId: c.pageId, state: c, updatedAt: c.reviewedAt ?? 0 })))
            .onConflictDoUpdate({
              target: [cardStates.userId, cardStates.key],
              set: { pageId: sql`excluded.page_id`, state: sql`excluded.state`, updatedAt: sql`excluded.updated_at` },
              setWhere: sql`excluded.updated_at >= ${cardStates.updatedAt}`,
            });
          break;
        }
        case "deleteCards":
          if (op.keys.length) await tx.delete(cardStates).where(and(eq(cardStates.userId, uid), inArray(cardStates.key, op.keys)));
          break;
        case "settings":
          await tx
            .insert(userSettings)
            .values({ userId: uid, settings: op.settings, updatedAt: now })
            .onConflictDoUpdate({ target: userSettings.userId, set: { settings: op.settings, updatedAt: now } });
          break;
        case "clear":
          await tx.delete(cardStates).where(eq(cardStates.userId, uid));
          await tx.delete(pages).where(eq(pages.userId, uid));
          break;
      }
    }
  });
  return json({ ok: true });
}
