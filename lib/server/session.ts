import "server-only";
import { getAuth } from "./auth";
import { cloudEnabled } from "./db";

export async function currentUser(headers: Headers) {
  if (!cloudEnabled()) return null;
  const s = await getAuth().api.getSession({ headers });
  return s?.user ?? null;
}

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
