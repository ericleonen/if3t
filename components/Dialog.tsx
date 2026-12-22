"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePresence } from "@/lib/presence";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  onClose,
  children,
  className,
  label,
  labelledBy,
}: {
  open: boolean;
  onClose(): void;
  children: ReactNode;
  className?: string;
  label?: string;
  labelledBy?: string;
}) {
  const { mounted, closing } = usePresence(open, 160);
  const box = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    prev.current = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => {
      const b = box.current;
      if (!b || b.contains(document.activeElement)) return;
      (b.querySelector<HTMLElement>("[data-autofocus]") ?? b.querySelector<HTMLElement>(FOCUSABLE) ?? b).focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab" && box.current) {
        const els = Array.from(box.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => x.offsetParent);
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      prev.current?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <div className={`overlay ${closing ? "out" : "in"}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        className={`dialog ${className ?? ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
