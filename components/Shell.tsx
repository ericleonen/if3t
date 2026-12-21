"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SearchDialog } from "./SearchDialog";
import { SettingsDialog } from "./SettingsDialog";
import { Sidebar } from "./Sidebar";

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const bare = pathname.endsWith("/practice");
  const [search, setSearch] = useState(false);
  const [settings, setSettings] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (bare) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bare]);

  useEffect(() => setDrawer(false), [pathname]);

  const closeSearch = useCallback(() => setSearch(false), []);
  const closeSettings = useCallback(() => setSettings(false), []);

  if (bare) return <>{children}</>;

  return (
    <div className={`shell ${drawer ? "drawer-open" : ""}`}>
      <button className="drawer-toggle" onClick={() => setDrawer((v) => !v)} aria-label="Menu">
        <span />
        <span />
        <span />
      </button>
      <Sidebar onSearch={() => setSearch(true)} onSettings={() => setSettings(true)} />
      <main className="main">{children}</main>
      <SearchDialog open={search} onClose={closeSearch} />
      <SettingsDialog open={settings} onClose={closeSettings} />
    </div>
  );
}
