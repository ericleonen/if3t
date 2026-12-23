import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "./db";
import { sendEmail } from "./email";
import * as schema from "./schema";

function socialProviders(): BetterAuthOptions["socialProviders"] {
  const p: NonNullable<BetterAuthOptions["socialProviders"]> = {};
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    p.google = { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET };
  }
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    p.github = { clientId: process.env.GITHUB_CLIENT_ID, clientSecret: process.env.GITHUB_CLIENT_SECRET };
  }
  return p;
}

export const enabledProviders = () => Object.keys(socialProviders() ?? {}) as ("google" | "github")[];

/** Preview deployments get their own origin; trust it alongside the main URL. */
function trustedOrigins() {
  const out: string[] = [];
  if (process.env.BETTER_AUTH_URL) out.push(process.env.BETTER_AUTH_URL);
  if (process.env.VERCEL_URL) out.push(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) out.push(`https://${process.env.VERCEL_BRANCH_URL}`);
  return out;
}

function create() {
  return betterAuth({
    appName: "if3t",
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        rateLimit: schema.rateLimit,
      },
    }),
    trustedOrigins: trustedOrigins(),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail(
          user.email,
          "Reset your if3t password",
          `Someone asked to reset the password for your if3t account.\n\nSet a new one here (the link works for an hour):\n${url}\n\nIf it wasn't you, ignore this email.`,
        );
      },
    },
    socialProviders: socialProviders(),
    account: { accountLinking: { enabled: true, trustedProviders: ["google", "github"] } },
    user: {
      deleteUser: { enabled: true },
      // Email isn't verified at sign-up, so changing it doesn't need a confirmation mail either.
      changeEmail: { enabled: true, updateEmailWithoutVerification: true },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      // Checked against the database on every request, so signing out or changing the
      // password ends other sessions immediately.
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: process.env.NODE_ENV === "production",
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 8 },
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 300, max: 3 },
        "/change-password": { window: 60, max: 5 },
      },
    },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof create>;
const g = globalThis as unknown as { __if3tAuth?: Auth };

export function getAuth(): Auth {
  return (g.__if3tAuth ??= create());
}
