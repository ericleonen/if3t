"use client";

import { useEffect, useRef, useState } from "react";

export function BlockMenu({
  heading,
  onMove,
  onDelete,
  onClose,
}: {
  heading: boolean;
  onMove(dir: -1 | 1): void;
  onDelete(): void;
  onClose(refocus: boolean): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [mod, setMod] = useState("Ctrl ⇧");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⇧⌘");
  }, []);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (box.current?.contains(t) || t.closest?.(".grip")) return;
      close.current(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = Array.from(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      onClose(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const d = e.key === "ArrowDown" ? 1 : -1;
      items[(i + d + items.length) % items.length]?.focus();
    } else if (e.key === "Tab") onClose(false);
  };

  return (
    <div ref={box} className="popover block-menu in" role="menu" aria-label="Line options" onKeyDown={onKeyDown}>
      <button role="menuitem" className="menu-item" onClick={() => onMove(-1)}>
        Move up <kbd>{mod}↑</kbd>
      </button>
      <button role="menuitem" className="menu-item" onClick={() => onMove(1)}>
        Move down <kbd>{mod}↓</kbd>
      </button>
      <div className="menu-sep" role="separator" />
      <button role="menuitem" className="menu-item danger-text" onClick={onDelete}>
        {heading ? "Delete heading" : "Delete"}
      </button>
    </div>
  );
}
