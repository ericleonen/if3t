"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { collectCards, countDue } from "@/lib/cards";
import { useStore } from "@/lib/store";

export function Sidebar({ onSearch, onSettings }: { onSearch(): void; onSettings(): void }) {
  const { pages, cards, createPage, ready } = useStore();
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const [mod, setMod] = useState("Ctrl");

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘");
  }, []);

  const due = useMemo(() => {
    const now = Date.now();
    const m = new Map<string, number>();
    for (const p of pages) m.set(p.id, countDue(collectCards(p), cards, now));
    return m;
  }, [pages, cards]);

  const newPage = () => {
    const p = createPage();
    router.push(`/p/${p.id}`);
  };

  return (
    <aside className="sidebar">
      <Link href="/" className="wordmark" aria-label="Q">
        Q
      </Link>
      <nav className="menu">
        <button onClick={newPage}>New</button>
        <button onClick={onSearch}>
          Search <kbd>{mod === "⌘" ? "⌘K" : "Ctrl K"}</kbd>
        </button>
        <button onClick={onSettings}>Settings</button>
      </nav>
      <div className="side-label">Notes</div>
      <ul className="page-list">
        {ready &&
          pages.map((p) => {
            const n = due.get(p.id) ?? 0;
            return (
              <li key={p.id}>
                <Link href={`/p/${p.id}`} className={params?.id === p.id ? "on" : undefined}>
                  <span className="page-name">{p.title || "Untitled"}</span>
                  {n > 0 && <span className="due">{n}</span>}
                </Link>
              </li>
            );
          })}
      </ul>
    </aside>
  );
}
