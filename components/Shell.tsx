"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useMedia, usePresence } from "@/lib/presence";
import { SearchDialog } from "./SearchDialog";
import { SettingsDialog } from "./SettingsDialog";
import { Sidebar } from "./Sidebar";

const AUTH_ROUTES = new Set(["/login", "/signup", "/forgot", "/reset-password"]);

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const bare = pathname.endsWith("/practice") || AUTH_ROUTES.has(pathname);
  const narrow = useMedia("(max-width: 760px)");
  const [search, setSearch] = useState(false);
  const [settings, setSettings] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const backdrop = usePresence(drawer && narrow, 200);

  useEffect(() => {
    if (bare) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDrawer(false);
        setSearch((v) => !v);
      } else if (e.key === "Escape" && drawer) setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bare, drawer]);

  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    if (!narrow) setDrawer(false);
  }, [narrow]);

  const closeSearch = useCallback(() => setSearch(false), []);
  const closeSettings = useCallback(() => setSettings(false), []);

  if (bare) return <>{children}</>;

  return (
    <div className={`shell ${drawer ? "drawer-open" : ""}`}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <button
        className="drawer-toggle icon-btn"
        onClick={() => setDrawer((v) => !v)}
        aria-label={drawer ? "Close sidebar" : "Open sidebar"}
        aria-expanded={drawer}
        aria-controls="sidebar"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
          <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      <Sidebar
        inert={narrow && !drawer}
        onSearch={() => {
          setDrawer(false);
          setSearch(true);
        }}
        onSettings={() => {
          setDrawer(false);
          setSettings(true);
        }}
      />
      {backdrop.mounted && (
        <div className={`backdrop ${backdrop.closing ? "out" : "in"}`} onClick={() => setDrawer(false)} aria-hidden />
      )}
      <main className="main" id="content" tabIndex={-1}>
        {children}
      </main>
      <SearchDialog open={search} onClose={closeSearch} />
      <SettingsDialog open={settings} onClose={closeSettings} />
    </div>
  );
}
