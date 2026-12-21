"use client";

import { useEffect, type ReactNode } from "react";

export function Dialog({
  open,
  onClose,
  children,
  className,
}: {
  open: boolean;
  onClose(): void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog ${className ?? ""}`} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}
