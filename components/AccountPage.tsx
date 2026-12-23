"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { forgetAccount, useAccount } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { CloudRepository } from "@/lib/repo";
import { useStore } from "@/lib/store";
import { Field, message } from "./AuthForm";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="acct-section" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function useForm(run: (f: FormData) => Promise<string | void>) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMsg(null);
    try {
      const ok = await run(new FormData(form));
      setMsg({ ok: true, text: ok || "Saved." });
    } catch (err) {
      setMsg({ ok: false, text: message(err) });
    } finally {
      setBusy(false);
    }
  };
  const status = msg && (
    <p className={msg.ok ? "auth-ok" : "auth-error"} role={msg.ok ? "status" : "alert"}>
      {msg.text}
    </p>
  );
  return { busy, onSubmit, status };
}

/** Flushes unsent edits, signs out, and removes this account's copy from the device. */
export async function signOutEverywhere(flushRemote: () => Promise<boolean>, userId: string) {
  const done = await flushRemote();
  if (!done && !window.confirm("Some changes haven’t reached the server yet and will be lost. Sign out anyway?")) return;
  await authClient.signOut().catch(() => {});
  localStorage.removeItem(CloudRepository.cacheKey(userId));
  localStorage.removeItem(CloudRepository.outboxKey(userId));
  forgetAccount();
  window.location.assign("/");
}

export function AccountPage() {
  const { cloud, status, user } = useAccount();
  const { flushRemote, pages, sync } = useStore();
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (status !== "user") return;
    setName(user!.name);
    setEmail(user!.email);
    authClient
      .listAccounts()
      .then(({ data }) => setHasPassword(!!data?.some((a) => a.providerId === "credential")))
      .catch(() => setHasPassword(null));
  }, [status, user]);

  const profile = useForm(async (f) => {
    const next = String(f.get("name") ?? "").trim();
    if (!next) throw new Error("Name can’t be empty.");
    const { error } = await authClient.updateUser({ name: next });
    if (error) throw error;
    localStorage.setItem("if3t:account", JSON.stringify({ ...user, name: next }));
    setName(next);
  });

  const mail = useForm(async (f) => {
    const next = String(f.get("email") ?? "").trim();
    if (next === email) return "That’s already your email.";
    const { error } = await authClient.changeEmail({ newEmail: next, callbackURL: "/account" });
    if (error) throw error;
    localStorage.setItem("if3t:account", JSON.stringify({ ...user, email: next }));
    setEmail(next);
    return "Email updated.";
  });

  const password = useForm(async (f) => {
    const newPassword = String(f.get("new") ?? "");
    if (newPassword !== String(f.get("confirm") ?? "")) throw new Error("Passwords don’t match.");
    const { error } = await authClient.changePassword({
      currentPassword: String(f.get("current") ?? ""),
      newPassword,
      revokeOtherSessions: true,
    });
    if (error) throw error;
    return "Password changed. Other devices were signed out.";
  });

  const remove = useForm(async (f) => {
    const { error } = await authClient.deleteUser(hasPassword ? { password: String(f.get("password") ?? "") } : {});
    if (error) throw error;
    localStorage.removeItem(CloudRepository.cacheKey(user!.id));
    localStorage.removeItem(CloudRepository.outboxKey(user!.id));
    forgetAccount();
    window.location.assign("/");
  });

  if (status === "loading") return <div className="acct" />;

  if (!cloud || status !== "user") {
    return (
      <div className="acct">
        <h1 className="acct-title">Account</h1>
        {cloud ? (
          <>
            <p className="acct-lede">Sign in to keep your pages and progress in sync across devices.</p>
            <div className="row-buttons">
              <Link className="btn primary" href="/login">
                Sign in
              </Link>
              <Link className="btn" href="/signup">
                Create an account
              </Link>
            </div>
          </>
        ) : (
          <p className="acct-lede">Accounts aren’t set up on this deployment. Your pages are saved in this browser.</p>
        )}
      </div>
    );
  }

  return (
    <div className="acct">
      <h1 className="acct-title">{name || "Account"}</h1>
      <p className="acct-lede">
        {email} · {pages.length} {pages.length === 1 ? "page" : "pages"} ·{" "}
        <span className={`sync-text ${sync}`}>{SYNC_TEXT[sync]}</span>
      </p>

      <Section title="Profile">
        <form onSubmit={profile.onSubmit} className="acct-form">
          <Field label="Name" name="name" defaultValue={name} key={`n-${name}`} maxLength={80} autoComplete="name" required />
          {profile.status}
          <button className="btn" disabled={profile.busy}>
            Save name
          </button>
        </form>
        <form onSubmit={mail.onSubmit} className="acct-form">
          <Field label="Email" name="email" type="email" defaultValue={email} key={`e-${email}`} autoComplete="email" required />
          {mail.status}
          <button className="btn" disabled={mail.busy}>
            Change email
          </button>
        </form>
      </Section>

      {hasPassword && (
        <Section title="Password">
          <form onSubmit={password.onSubmit} className="acct-form">
            <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
            <Field label="New password" name="new" type="password" autoComplete="new-password" minLength={8} maxLength={128} required hint="At least 8 characters." />
            <Field label="Confirm" name="confirm" type="password" autoComplete="new-password" required />
            {password.status}
            <button className="btn" disabled={password.busy}>
              Change password
            </button>
          </form>
        </Section>
      )}

      <Section title="Session">
        <div className="row-buttons">
          <button className="btn" onClick={() => void signOutEverywhere(flushRemote, user!.id)}>
            Sign out
          </button>
        </div>
      </Section>

      <Section title="Delete account">
        <p className="acct-note">Removes your account, every page and all practice history. This can’t be undone.</p>
        {!confirmDelete ? (
          <button className="btn ghost danger-text" onClick={() => setConfirmDelete(true)}>
            Delete account…
          </button>
        ) : (
          <form onSubmit={remove.onSubmit} className="acct-form">
            {hasPassword && <Field label="Password" name="password" type="password" autoComplete="current-password" required autoFocus />}
            {remove.status}
            <div className="row-buttons">
              <button className="btn danger" disabled={remove.busy}>
                Delete forever
              </button>
              <button type="button" className="btn ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </Section>
    </div>
  );
}

export const SYNC_TEXT: Record<string, string> = {
  synced: "Synced",
  saving: "Saving…",
  offline: "Offline: changes will sync later",
  error: "Can’t reach the server; retrying",
  "signed-out": "Signed out: sign in again to sync",
};
