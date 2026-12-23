"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { authClient } from "./auth-client";

export type AccountUser = { id: string; name: string; email: string; image?: string | null };

type Account = {
  /** accounts exist on this deployment (a database is configured) */
  cloud: boolean;
  status: "loading" | "guest" | "user";
  user: AccountUser | null;
};

const REMEMBER = "if3t:account";
const Ctx = createContext<Account>({ cloud: false, status: "guest", user: null });

function remembered(): AccountUser | null {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER) ?? "null");
  } catch {
    return null;
  }
}

export function AccountProvider({ cloud, children }: { cloud: boolean; children: ReactNode }) {
  const [acct, setAcct] = useState<Account>({ cloud, status: cloud ? "loading" : "guest", user: null });

  useEffect(() => {
    if (!cloud) return;
    let live = true;
    (async () => {
      let user: AccountUser | null = null;
      let reachable = true;
      try {
        const { data, error } = await authClient.getSession();
        if (data?.user) user = { id: data.user.id, name: data.user.name, email: data.user.email, image: data.user.image };
        else if (error && (!error.status || error.status >= 500)) reachable = false;
      } catch {
        reachable = false;
      }
      // Offline or server down: keep working on the cached copy of the last account.
      if (!reachable) user = remembered();
      else if (user) localStorage.setItem(REMEMBER, JSON.stringify(user));
      else localStorage.removeItem(REMEMBER);
      if (live) setAcct({ cloud, status: user ? "user" : "guest", user });
    })();
    return () => {
      live = false;
    };
  }, [cloud]);

  return <Ctx.Provider value={acct}>{children}</Ctx.Provider>;
}

export const useAccount = () => useContext(Ctx);

export function forgetAccount() {
  localStorage.removeItem(REMEMBER);
}
