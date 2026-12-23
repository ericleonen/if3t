"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { collectCards, countDue } from "@/lib/cards";
import { useDragList } from "@/lib/drag";
import { useAccount } from "@/lib/account";
import { useStore } from "@/lib/store";
import { SYNC_TEXT } from "./AccountPage";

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

function AccountFooter() {
  const { cloud, status, user } = useAccount();
  const { sync, adopted, dismissAdopted } = useStore();
  const params = usePathname();
  if (!cloud || status === "loading") return null;
  return (
    <div className="side-foot">
      {adopted > 0 && (
        <div className="adopted" role="status">
          <span>
            Moved {adopted} {adopted === 1 ? "page" : "pages"} from this browser into your account.
          </span>
          <button className="icon-btn" aria-label="Dismiss" onClick={dismissAdopted}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
      {status === "user" && user ? (
        <Link href="/account" className={`acct-chip ${params === "/account" ? "on" : ""}`} aria-current={params === "/account" ? "page" : undefined}>
          <span className="avatar" aria-hidden>
            {(user.name || user.email).slice(0, 1).toUpperCase()}
          </span>
          <span className="acct-name">{user.name || user.email}</span>
          <span className={`sync-dot ${sync}`} title={SYNC_TEXT[sync]} role="img" aria-label={SYNC_TEXT[sync]} />
        </Link>
      ) : (
        <div className="guest">
          <span>Saved in this browser only.</span>
          <Link href="/login" className="btn small">
            Sign in
          </Link>
        </div>
      )}
    </div>
  );
}

export function Sidebar({ onSearch, onSettings, inert }: { onSearch(): void; onSettings(): void; inert?: boolean }) {
  const { pages, sorted, cards, createPage, movePage, ready } = useStore();
  const side = useRef<HTMLElement>(null);
  const [announce, setAnnounce] = useState("");
  const [justMoved, setJustMoved] = useState<string | null>(null);
  const refocus = useRef<string | null>(null);

  const move = (id: string, beforeId: string | null) => {
    movePage(id, beforeId);
    setJustMoved(id);
    setTimeout(() => setJustMoved((v) => (v === id ? null : v)), 700);
    const title = pages.find((p) => p.id === id)?.title || "Untitled";
    setAnnounce(`Moved ${title}.`);
  };

  const drag = useDragList({
    getEls: () => Array.from(side.current?.querySelectorAll<HTMLElement>(".page-list > li[data-id]") ?? []),
    group: (id) => [id],
    scroller: () => side.current,
    lane: () => side.current?.querySelector<HTMLElement>(".page-list") ?? null,
    onDrop: (ids, beforeId) => move(ids[0], beforeId),
  });

  useEffect(() => {
    const id = refocus.current;
    if (!id) return;
    refocus.current = null;
    side.current?.querySelector<HTMLElement>(`li[data-id="${id}"] a`)?.focus();
  });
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
    <aside className="sidebar" id="sidebar" inert={inert} aria-label="Sidebar" ref={side}>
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
            sorted.map((p, i) => {
              const n = due.get(p.id) ?? 0;
              const on = params?.id === p.id;
              return (
                <li key={p.id} data-id={p.id} className={justMoved === p.id ? "just-moved" : undefined}>
                  <Link
                    href={`/p/${p.id}`}
                    className={on ? "on" : undefined}
                    aria-current={on ? "page" : undefined}
                    aria-keyshortcuts="Meta+Shift+ArrowUp Meta+Shift+ArrowDown"
                    draggable={false}
                    onPointerDown={(e) => drag(e, p.id, "press")}
                    onContextMenu={(e) => {
                      if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === "touch") e.preventDefault();
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === "ArrowUp" || e.key === "ArrowDown") && (e.metaKey || e.ctrlKey) && e.shiftKey) {
                        e.preventDefault();
                        refocus.current = p.id;
                        if (e.key === "ArrowUp") {
                          if (i > 0) move(p.id, sorted[i - 1].id);
                        } else if (i < sorted.length - 1) move(p.id, sorted[i + 2]?.id ?? null);
                      }
                    }}
                  >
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
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
      <AccountFooter />
    </aside>
  );
}
