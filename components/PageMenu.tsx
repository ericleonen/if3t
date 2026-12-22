"use client";

import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/lib/presence";

export function PageMenu({ onDelete }: { onDelete(): void }) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(false);
  const { mounted, closing } = usePresence(open, 120);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setArmed(false);
      return;
    }
    first.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="menu-wrap" ref={wrap}>
      <button
        ref={btn}
        className="icon-btn"
        aria-label="Page options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
          <circle cx="4" cy="9" r="1.4" fill="currentColor" />
          <circle cx="9" cy="9" r="1.4" fill="currentColor" />
          <circle cx="14" cy="9" r="1.4" fill="currentColor" />
        </svg>
      </button>
      {mounted && (
        <div className={`popover menu ${closing ? "out" : "in"}`} role="menu">
          <button
            ref={first}
            role="menuitem"
            className={`menu-item ${armed ? "danger" : ""}`}
            onClick={() => {
              if (!armed) return setArmed(true);
              setOpen(false);
              onDelete();
            }}
          >
            {armed ? "Delete this page?" : "Delete page"}
          </button>
        </div>
      )}
    </div>
  );
}
