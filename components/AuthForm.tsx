"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import { Wordmark } from "./Sidebar";

export type Provider = "google" | "github";
type Mode = "login" | "signup" | "forgot" | "reset";

const TITLE: Record<Mode, string> = {
  login: "Sign in",
  signup: "Create an account",
  forgot: "Reset your password",
  reset: "Choose a new password",
};

const SUBMIT: Record<Mode, string> = {
  login: "Sign in",
  signup: "Create account",
  forgot: "Send link",
  reset: "Save password",
};

const PROVIDER_NAME: Record<Provider, string> = { google: "Google", github: "GitHub" };

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth" id="content">
      <Link href="/" className="auth-mark" aria-label="if3t home">
        <Wordmark />
      </Link>
      <div className="auth-card">{children}</div>
    </main>
  );
}

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-h` : undefined} {...input} />
      {hint && (
        <div className="field-hint" id={`${id}-h`}>
          {hint}
        </div>
      )}
    </div>
  );
}

/** Full reload so every part of the app picks up the new session. */
const go = (path: string) => window.location.assign(path);

export function AuthForm({ mode, providers, enabled }: { mode: Mode; providers: Provider[]; enabled: boolean }) {
  const params = useSearchParams();
  const token = params?.get("token") ?? "";
  const linkError = params?.get("error");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    mode === "reset" && (linkError || !token) ? "This reset link is invalid or has expired." : null,
  );
  const [sent, setSent] = useState(false);
  // Until React takes over, a submit would be a native form post; keep the buttons off.
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);

  if (!enabled) {
    return (
      <AuthShell>
        <h1>{TITLE[mode]}</h1>
        <p className="auth-note">Accounts aren’t set up on this deployment yet. Your pages are saved in this browser.</p>
        <Link className="btn" href="/">
          Back to pages
        </Link>
      </AuthShell>
    );
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") {
        const { error } = await authClient.signIn.email({ email, password });
        if (error) throw error;
        go("/");
      } else if (mode === "signup") {
        const name = String(f.get("name") ?? "").trim() || email.split("@")[0];
        const { error } = await authClient.signUp.email({ name, email, password });
        if (error) throw error;
        go("/");
      } else if (mode === "forgot") {
        const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        if (error) throw error;
        setSent(true);
        setBusy(false);
      } else {
        if (password !== String(f.get("confirm") ?? "")) throw new Error("Passwords don’t match.");
        const { error } = await authClient.resetPassword({ newPassword: password, token });
        if (error) throw error;
        go("/login?reset=1");
      }
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  const social = async (provider: Provider) => {
    setBusy(true);
    setError(null);
    const { error } = await authClient.signIn.social({ provider, callbackURL: "/" });
    if (error) {
      setError(message(error));
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthShell>
        <h1>Check your email</h1>
        <p className="auth-note">If an account uses that address, a link to reset its password is on the way.</p>
        <Link className="btn" href="/login">
          Back to sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>{TITLE[mode]}</h1>
      {mode === "login" && params?.get("reset") && <p className="auth-ok">Password changed. Sign in with the new one.</p>}
      {(mode === "login" || mode === "signup") && providers.length > 0 && (
        <>
          <div className="auth-social">
            {providers.map((p) => (
              <button key={p} type="button" className="btn" disabled={!live || busy} onClick={() => void social(p)}>
                Continue with {PROVIDER_NAME[p]}
              </button>
            ))}
          </div>
          <div className="auth-or" aria-hidden>
            or
          </div>
        </>
      )}
      <form onSubmit={submit} method="post" action="#">
        {mode === "signup" && <Field label="Name" name="name" autoComplete="name" maxLength={80} autoFocus />}
        {mode !== "reset" && (
          <Field label="Email" name="email" type="email" required autoComplete="email" autoFocus={mode !== "signup"} />
        )}
        {mode !== "forgot" && (
          <Field
            label={mode === "reset" ? "New password" : "Password"}
            name="password"
            type="password"
            required
            minLength={mode === "login" ? undefined : 8}
            maxLength={128}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            hint={mode === "login" ? undefined : "At least 8 characters."}
            autoFocus={mode === "reset"}
          />
        )}
        {mode === "reset" && <Field label="Confirm" name="confirm" type="password" required autoComplete="new-password" />}
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary large" type="submit" disabled={!live || busy || (mode === "reset" && !token)}>
          {busy ? "…" : SUBMIT[mode]}
        </button>
      </form>
      <div className="auth-links">
        {mode === "login" && (
          <>
            <Link href="/forgot">Forgot password?</Link>
            <span>
              New here? <Link href="/signup">Create an account</Link>
            </span>
          </>
        )}
        {mode === "signup" && (
          <span>
            Have an account? <Link href="/login">Sign in</Link>
          </span>
        )}
        {(mode === "forgot" || mode === "reset") && <Link href="/login">Back to sign in</Link>}
      </div>
      {mode === "signup" && <p className="auth-fine">Pages you’ve written in this browser move into your account.</p>}
    </AuthShell>
  );
}

export function message(err: unknown): string {
  const e = err as { message?: string; code?: string; status?: number } | null;
  if (e?.status === 429) return "Too many attempts. Wait a minute and try again.";
  if (e?.code === "INVALID_EMAIL_OR_PASSWORD") return "Wrong email or password.";
  if (e?.code === "USER_ALREADY_EXISTS" || e?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL")
    return "An account with that email already exists.";
  if (e?.code === "INVALID_TOKEN") return "This reset link is invalid or has expired.";
  if (e?.code === "INVALID_PASSWORD") return "Wrong password.";
  return e?.message || "Something went wrong. Try again.";
}
