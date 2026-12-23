import { toNextJsHandler } from "better-auth/next-js";
import { cloudEnabled } from "@/lib/server/db";
import { getAuth } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const off = () => Response.json({ error: "Accounts are not configured on this deployment." }, { status: 503 });

export async function GET(req: Request) {
  if (!cloudEnabled()) return off();
  return toNextJsHandler(getAuth()).GET(req);
}

export async function POST(req: Request) {
  if (!cloudEnabled()) return off();
  return toNextJsHandler(getAuth()).POST(req);
}
