"use client";

import { useEffect, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent, type FocusEvent } from "react";
import {
  atomAdjacent,
  caretAfter,
  hasStaleZw,
  caretBefore,
  ensureZw,
  isAtom,
  makeMathChip,
  placeCaret,
  rangeFromPoint,
  selPoint,
  serialize,
  setCaret,
} from "@/lib/dom";
import { normalizeArrows } from "@/lib/parse";
import { lineHTML } from "@/lib/render";

export type Level = 0 | 1 | 2 | 3;
export type CaretPos = number | "end" | { x: number; y: number };

export type LineApi = {
  sync(): void;
  closeMath(chip: HTMLElement, caret: "after" | "before" | null, literal?: boolean): void;
  el(): HTMLElement | null;
};

type Props = {
  value: string;
  level: Level;
  label: string;
  placeholder: string;
  describedBy?: string;
  caret: { pos: CaretPos; n: number } | null;
  apiRef(api: LineApi | null): void;
  onChange(body: string): void;
  onLevel(level: Level, body: string): void;
  onEnter(body: string): void;
  onBackspaceStart(body: string): void;
  onDeleteEnd(body: string): void;
  onArrowOut(dir: -1 | 1): void;
  onMove(dir: -1 | 1, caret: number): void;
  onIndent(dir: -1 | 1): boolean;
  onBlur(e: FocusEvent<HTMLDivElement>): void;
  onPasteLines(lines: string[], before: string, after: string): void;
  onOpenMath(chip: HTMLElement, isNew: boolean): void;
};

type Snap = { text: string; caret: number };

export function cleanPastedLine(l: string) {
  return l.replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, "").replace(/\s+/g, " ").trim();
}

export function LineEditor(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const P = useRef(props);
  P.current = props;
  const shown = useRef<string | null>(null);
  const composing = useRef(false);
  const hist = useRef<Snap[]>([]);
  const hIdx = useRef(0);
  const lastPush = useRef(0);

  const el = () => ref.current!;

  const render = (text: string) => {
    el().innerHTML = lineHTML(text, { editable: true });
    shown.current = text;
    el().dataset.empty = text ? "false" : "true";
  };

  const push = (s: Snap) => {
    const now = Date.now();
    if (now - lastPush.current < 600 && hIdx.current > 0) hist.current[hIdx.current] = s;
    else {
      hist.current = hist.current.slice(0, hIdx.current + 1);
      hist.current.push(s);
      hIdx.current = hist.current.length - 1;
    }
    lastPush.current = now;
  };

  const emit = (text: string, caret: number, record = true) => {
    shown.current = text;
    el().dataset.empty = text ? "false" : "true";
    if (record) push({ text, caret });
    P.current.onChange(text);
  };

  const restore = (i: number) => {
    const s = hist.current[i];
    if (!s) return;
    hIdx.current = i;
    lastPush.current = 0;
    render(s.text);
    placeCaret(el(), s.caret);
    P.current.onChange(s.text);
  };
  const undo = () => restore(hIdx.current - 1);
  const redo = () => restore(hIdx.current + 1);

  const clearSel = () => el().querySelectorAll(".m.sel").forEach((n) => n.classList.remove("sel"));

  // Rebuild only when the value changed from outside.
  useLayoutEffect(() => {
    if (shown.current !== props.value) render(props.value);
    if (!hist.current.length) hist.current = [{ text: props.value, caret: props.value.length }];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.value]);

  useLayoutEffect(() => {
    const c = props.caret;
    if (!c) return;
    const root = el();
    root.focus({ preventScroll: true });
    if (typeof c.pos === "object") {
      const { x, y } = c.pos;
      const r = rangeFromPoint(x, y);
      if (r && root.contains(r.startContainer) && !(r.startContainer as Element).closest?.("[data-src]")) {
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(r);
      } else placeCaret(root, Infinity);
      const hit = (document.elementFromPoint(x, y) as Element | null)?.closest(".m[data-src]") as HTMLElement | null;
      if (hit && root.contains(hit)) {
        caretAfter(hit);
        P.current.onOpenMath(hit, false);
      }
    } else placeCaret(root, c.pos === "end" ? Infinity : c.pos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.caret?.n]);

  const handleInput = () => {
    if (composing.current) return;
    const root = el();
    clearSel();
    const { text, caret } = serialize(root, selPoint(root));
    if (P.current.level === 0) {
      const h = /^(#{1,3}) /.exec(text);
      if (h) {
        const body = text.slice(h[0].length);
        render(body);
        placeCaret(root, Math.max(0, caret - h[0].length));
        P.current.onLevel(h[1].length as Level, body);
        return;
      }
      const n = normalizeArrows(text, caret);
      if (n.text !== text) {
        render(n.text);
        placeCaret(root, n.caret);
        emit(n.text, n.caret);
        return;
      }
    }
    if (hasStaleZw(root)) {
      render(text);
      placeCaret(root, caret);
    }
    emit(text, caret);
  };

  const removeAtom = (atom: HTMLElement, text: string, caret: number, dir: -1 | 1) => {
    const root = el();
    const src = atom.getAttribute("data-src") ?? "";
    if (atom.classList.contains("m") && src && !atom.classList.contains("sel")) {
      clearSel();
      atom.classList.add("sel");
      return true;
    }
    const start = dir < 0 ? caret - src.length : caret;
    const end = start + src.length;
    let next: string;
    let nc: number;
    if (text.slice(start, end) === src) {
      const spacer = atom.classList.contains("arr") && start > 0 && end < text.length ? " " : "";
      next = text.slice(0, start) + spacer + text.slice(end);
      nc = start;
    } else {
      atom.remove();
      const s = serialize(root, selPoint(root));
      next = s.text;
      nc = s.caret;
    }
    render(next);
    placeCaret(root, nc);
    emit(next, nc);
    return true;
  };

  const backspace = () => {
    const root = el();
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed) return false;
    const at = selPoint(root);
    if (!at) return false;
    const { text, caret } = serialize(root, at);
    if (caret === 0) {
      P.current.onBackspaceStart(text);
      return true;
    }
    const atom = atomAdjacent(root, at, -1);
    if (!atom) {
      clearSel();
      return false;
    }
    return removeAtom(atom, text, caret, -1);
  };

  const del = () => {
    const root = el();
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed) return false;
    const at = selPoint(root);
    if (!at) return false;
    const { text, caret } = serialize(root, at);
    if (caret >= text.length) {
      P.current.onDeleteEnd(text);
      return true;
    }
    const atom = atomAdjacent(root, at, 1);
    if (!atom) return false;
    return removeAtom(atom, text, caret, 1);
  };

  const openMath = () => {
    const root = el();
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    if (!root.contains(r.startContainer)) return;
    r.deleteContents();
    const chip = makeMathChip();
    r.insertNode(chip);
    ensureZw(root);
    caretAfter(chip);
    const { text, caret } = serialize(root, selPoint(root));
    emit(text, caret, false);
    P.current.onOpenMath(chip, true);
  };

  const enter = () => P.current.onEnter(serialize(el()).text);

  /** "\" typed right before "$" means a literal dollar sign. */
  const literalDollar = () => {
    const root = el();
    const at = selPoint(root);
    if (!at || at.node.nodeType !== 3 || at.offset < 1) return false;
    const t = at.node.nodeValue ?? "";
    if (t[at.offset - 1] !== "\\") return false;
    at.node.nodeValue = t.slice(0, at.offset - 1) + "$" + t.slice(at.offset);
    setCaret(at.node, at.offset);
    const s = serialize(root, selPoint(root));
    emit(s.text, s.caret);
    return true;
  };

  useEffect(() => {
    const root = el();
    const onBefore = (e: InputEvent) => {
      switch (e.inputType) {
        case "insertParagraph":
        case "insertLineBreak":
          e.preventDefault();
          enter();
          return;
        case "insertText":
          if (e.data === "$") {
            e.preventDefault();
            if (!literalDollar()) openMath();
          }
          return;
        case "deleteContentBackward":
          if (backspace()) e.preventDefault();
          return;
        case "deleteContentForward":
          if (del()) e.preventDefault();
          return;
        case "historyUndo":
          e.preventDefault();
          undo();
          return;
        case "historyRedo":
          e.preventDefault();
          redo();
          return;
        case "insertFromDrop":
          e.preventDefault();
          return;
      }
    };
    root.addEventListener("beforeinput", onBefore);

    P.current.apiRef({
      el: () => ref.current,
      sync: () => {
        const { text } = serialize(el());
        emit(text, text.length);
      },
      closeMath: (chip, mode, literal) => {
        const root = ref.current;
        if (!root || !root.contains(chip)) return;
        chip.classList.remove("editing");
        if (!chip.getAttribute("data-src")) {
          const t = document.createTextNode(literal ? "$" : "");
          chip.replaceWith(t);
          ensureZw(root);
          if (mode) {
            root.focus({ preventScroll: true });
            setCaret(t, t.length);
          }
        } else if (mode) {
          root.focus({ preventScroll: true });
          if (mode === "after") caretAfter(chip);
          else caretBefore(chip);
        }
        const s = serialize(root, selPoint(root));
        emit(s.text, s.caret);
      },
    });
    return () => {
      root.removeEventListener("beforeinput", onBefore);
      P.current.apiRef(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onVisualEdge = (dir: -1 | 1) => {
    const root = el();
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return false;
    const { text, caret } = serialize(root, selPoint(root));
    if (dir < 0 && caret === 0) return true;
    if (dir > 0 && caret >= text.length) return true;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect.height) return false;
    const box = root.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(root).lineHeight) || 24;
    return dir < 0 ? rect.top - box.top < lh * 0.75 : box.bottom - rect.bottom < lh * 0.75;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Backspace" && e.key !== "Delete") clearSel();
    if (e.key === "Enter") {
      e.preventDefault();
      if (!e.nativeEvent.isComposing) enter();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "b" || k === "i") {
        e.preventDefault();
        document.execCommand(k === "b" ? "bold" : "italic");
        return;
      }
      if (k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (k === "y") {
        e.preventDefault();
        redo();
        return;
      }
    }
    if ((e.key === "ArrowUp" || e.key === "ArrowDown") && (e.metaKey || e.ctrlKey) && e.shiftKey) {
      e.preventDefault();
      P.current.onMove(e.key === "ArrowUp" ? -1 : 1, serialize(el(), selPoint(el())).caret);
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const dir = e.key === "ArrowUp" ? -1 : 1;
      if (onVisualEdge(dir)) {
        e.preventDefault();
        P.current.onArrowOut(dir);
      }
      return;
    }
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.shiftKey) {
      const root = el();
      const sel = window.getSelection();
      if (!sel?.isCollapsed) return;
      const { text, caret } = serialize(root, selPoint(root));
      if (e.key === "ArrowLeft" && caret === 0) {
        e.preventDefault();
        P.current.onArrowOut(-1);
      } else if (e.key === "ArrowRight" && caret >= text.length) {
        e.preventDefault();
        P.current.onArrowOut(1);
      }
      return;
    }
    if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey && P.current.level === 0) {
      e.preventDefault();
      P.current.onIndent(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      el().blur();
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const raw = e.clipboardData.getData("text/plain");
    if (!raw) return;
    const root = el();
    window.getSelection()?.deleteFromDocument();
    const { text, caret } = serialize(root, selPoint(root));
    const before = text.slice(0, caret);
    const after = text.slice(caret);
    const rows = raw.split(/\r?\n/).filter((l) => cleanPastedLine(l));
    const lines = rows.map(cleanPastedLine);
    if (rows.length > 1) {
      P.current.onPasteLines(rows, before, after);
      return;
    }
    const ins = lines[0] ?? raw.replace(/\s+/g, " ");
    let next = before + ins + after;
    let nc = before.length + ins.length;
    if (P.current.level === 0) {
      const n = normalizeArrows(next, nc);
      next = n.text;
      nc = n.caret;
    }
    render(next);
    placeCaret(root, nc);
    emit(next, nc);
  };

  const onCopy = (e: ClipboardEvent<HTMLDivElement>) => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return;
    const d = document.createElement("div");
    d.appendChild(sel.getRangeAt(0).cloneContents());
    e.clipboardData.setData("text/plain", serialize(d).text);
    e.preventDefault();
  };

  const onCut = (e: ClipboardEvent<HTMLDivElement>) => {
    onCopy(e);
    window.getSelection()?.deleteFromDocument();
    handleInput();
  };

  return (
    <div
      ref={ref}
      className={`editable ${props.level ? `h${props.level}` : "line"}`}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="false"
      aria-label={props.label}
      aria-describedby={props.describedBy}
      data-placeholder={props.placeholder}
      spellCheck
      autoCapitalize="sentences"
      onInput={handleInput}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onCopy={onCopy}
      onCut={onCut}
      onBlur={(e) => P.current.onBlur(e)}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={() => {
        composing.current = false;
        handleInput();
      }}
      onMouseDown={(e) => {
        const chip = (e.target as Element).closest(".m[data-src]") as HTMLElement | null;
        if (chip && isAtom(chip)) {
          e.preventDefault();
          caretAfter(chip);
          P.current.onOpenMath(chip, false);
        } else clearSel();
      }}
    />
  );
}
