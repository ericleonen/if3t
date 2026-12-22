"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { texError } from "@/lib/render";

export type CloseMode = "after" | "before" | null;

export function MathPopover({
  chip,
  initial,
  initialDisplay,
  isNew,
  closing,
  onChange,
  onClose,
}: {
  chip: HTMLElement;
  initial: string;
  initialDisplay: boolean;
  isNew: boolean;
  closing: boolean;
  onChange(tex: string, display: boolean): void;
  onClose(mode: CloseMode, literal: boolean, target?: EventTarget | null): void;
}) {
  const [tex, setTex] = useState(initial);
  const [display, setDisplay] = useState(initialDisplay);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const err = useMemo(() => (tex.trim() ? texError(tex) : null), [tex]);

  const place = useCallback(() => {
    if (closing || !chip.isConnected) return;
    const r = chip.getBoundingClientRect();
    const w = box.current?.offsetWidth ?? 360;
    const h = box.current?.offsetHeight ?? 60;
    const vw = document.documentElement.clientWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const left = Math.min(Math.max(8, r.left), Math.max(8, vw - w - 8));
    let top = r.bottom + 8;
    let above = false;
    if (top + h > vh - 8 && r.top - h - 8 > 8) {
      top = r.top - h - 8;
      above = true;
    }
    setPos({ left, top, above });
  }, [chip, closing]);

  useLayoutEffect(place, [place, tex, err, display]);

  useEffect(() => {
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
    };
  }, [place]);

  useLayoutEffect(() => {
    chip.classList.add("editing");
    const i = input.current;
    if (i) {
      i.focus({ preventScroll: true });
      i.setSelectionRange(i.value.length, i.value.length);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (closing) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || chip.contains(t)) return;
      onClose(null, false, e.target);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [closing, chip, onClose]);

  const update = (v: string) => {
    if (v.includes("$")) {
      const clean = v.replaceAll("$", "");
      if (isNew && !display && tex === "" && clean === "") {
        setDisplay(true);
        onChange("", true);
        return;
      }
      setTex(clean);
      onChange(clean, display);
      onClose("after", false);
      return;
    }
    setTex(v);
    onChange(v, display);
  };

  const toggle = () => {
    const d = !display;
    setDisplay(d);
    onChange(tex, d);
    input.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const i = e.currentTarget;
    const collapsed = i.selectionStart === i.selectionEnd;
    if (e.key === "Enter" || e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      onClose("after", false);
    } else if (e.key === "ArrowRight" && collapsed && i.selectionEnd === i.value.length) {
      e.preventDefault();
      onClose("after", false);
    } else if (e.key === "ArrowLeft" && collapsed && i.selectionStart === 0) {
      e.preventDefault();
      onClose("before", false);
    } else if (e.key === "Backspace" && !i.value) {
      e.preventDefault();
      onClose("before", false);
    }
  };

  return createPortal(
    <div
      ref={box}
      className={`math-pop ${closing ? "out" : "in"} ${pos?.above ? "above" : ""}`}
      style={pos ? { left: pos.left, top: pos.top } : { opacity: 0, left: 0, top: 0 }}
      role="dialog"
      aria-label="Equation"
    >
      <div className="math-row">
        <input
          ref={input}
          className="math-input"
          value={tex}
          onChange={(e) => update(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="\frac{a}{b}"
          aria-label="LaTeX"
          aria-invalid={!!err}
          aria-describedby={err ? "math-err" : undefined}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          enterKeyHint="done"
          readOnly={closing}
        />
        <button
          type="button"
          className={`btn small mode ${display ? "on" : ""}`}
          aria-pressed={display}
          title="Block equation"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggle}
        >
          Block
        </button>
        <button
          type="button"
          className="btn primary small"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onClose("after", false)}
        >
          Done
        </button>
      </div>
      {err && (
        <div id="math-err" className="math-err" role="status">
          {err}
        </div>
      )}
    </div>,
    document.body,
  );
}
