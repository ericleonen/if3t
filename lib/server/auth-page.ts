import "server-only";
import type { Provider } from "@/components/AuthForm";

/** Reads env only; does not touch the database. */
export function authPageProps(): { enabled: boolean; providers: Provider[] } {
  const enabled = !!process.env.DATABASE_URL;
  const providers: Provider[] = [];
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) providers.push("google");
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) providers.push("github");
  return { enabled, providers };
}
