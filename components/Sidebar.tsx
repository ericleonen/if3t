"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { collectCards, countDue } from "@/lib/cards";
import { useStore } from "@/lib/store";

export function Wordmark() {
  return (
    <span className="wordmark-text" aria-label="if3t">
      if<span className="three">3</span>t
    </span>
  );
}

const icons = {
  new: <path d="M9 3.5v11M3.5 9h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />,
  search: (
    <>
      <circle cx="8" cy="8" r="4.6" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path d="M11.4 11.4 15 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  settings: (
    <>
      <circle cx="9" cy="9" r="2.3" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path
        d="M9 2.5v1.8M9 13.7v1.8M2.5 9h1.8M13.7 9h1.8M4.4 4.4l1.3 1.3M12.3 12.3l1.3 1.3M4.4 13.6l1.3-1.3M12.3 5.7l1.3-1.3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </>
  ),
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="ico">
      {icons[name]}
    </svg>
  );
}

export function Sidebar({ onSearch, onSettings, inert }: { onSearch(): void; onSettings(): void; inert?: boolean }) {
  const { pages, cards, createPage, ready } = useStore();
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const [mod, setMod] = useState("Ctrl K");

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘K");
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
    <aside className="sidebar" id="sidebar" inert={inert} aria-label="Sidebar">
      <Link href="/" className="wordmark">
        <Wordmark />
      </Link>
      <div className="menu-list">
        <button onClick={newPage}>
          <Icon name="new" />
          <span>New page</span>
        </button>
        <button onClick={onSearch} aria-keyshortcuts="Meta+K Control+K">
          <Icon name="search" />
          <span>Search</span>
          <kbd>{mod}</kbd>
        </button>
        <button onClick={onSettings}>
          <Icon name="settings" />
          <span>Settings</span>
        </button>
      </div>
      <nav aria-labelledby="pages-label">
        <div className="side-label" id="pages-label">
          Pages
        </div>
        <ul className="page-list">
          {ready &&
            pages.map((p) => {
              const n = due.get(p.id) ?? 0;
              const on = params?.id === p.id;
              return (
                <li key={p.id}>
                  <Link href={`/p/${p.id}`} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
                    <span className="page-name">{p.title || "Untitled"}</span>
                    {n > 0 && (
                      <span className="due" aria-label={`${n} due`}>
                        {n}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
        </ul>
      </nav>
    </aside>
  );
}
