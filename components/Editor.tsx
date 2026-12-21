"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ClipboardEvent } from "react";
import { collectCards, countDue } from "@/lib/cards";
import { uid } from "@/lib/id";
import { DISPLAY_ARROW, ERROR_TEXT, isBlank, isHeading, normalizeArrows, parseLine, type Parsed } from "@/lib/parse";
import { useStore } from "@/lib/store";
import type { Block } from "@/lib/types";
import { Tex } from "./Tex";

type FocusReq = { id: string; pos: number | "end" };

function clean(text: string) {
  const t = text.replace(/[\r\n]+/g, " ");
  return isHeading(t) ? t : normalizeArrows(t).text;
}

export function Editor({ pageId }: { pageId: string }) {
  const { pages, ready, cards: states, updatePage, deletePage } = useStore();
  const page = pages.find((p) => p.id === pageId);
  const router = useRouter();
  const params = useSearchParams();

  const [active, setActive] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; msg: string; n: number } | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const activeRef = useRef<string | null>(null);
  const focusReq = useRef<FocusReq | null>(null);
  const blocksRef = useRef<Block[]>([]);
  const areas = useRef(new Map<string, HTMLTextAreaElement>());
  const titleRef = useRef<HTMLInputElement>(null);

  blocksRef.current = page?.blocks ?? [];

  const commit = (blocks: Block[]) => {
    blocksRef.current = blocks;
    updatePage(pageId, { blocks });
  };

  const activate = (id: string | null, pos: number | "end" = "end", blocks = blocksRef.current) => {
    let next = blocks.filter((b) => b.id === id || !isBlank(b.text));
    if (!next.length) next = blocks.slice(0, 1);
    if (next.length !== blocks.length || blocks !== blocksRef.current) commit(next);
    activeRef.current = id;
    focusReq.current = id ? { id, pos } : null;
    setActive(id);
  };

  // Brand-new empty page: put the cursor in the title.
  useEffect(() => {
    if (!ready || !page) return;
    if (!page.title && page.blocks.length <= 1 && isBlank(page.blocks[0]?.text ?? "")) titleRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pageId]);

  // Jump to a block from search.
  const target = params.get("b");
  useEffect(() => {
    if (!ready || !target) return;
    const el = document.getElementById(`b-${target}`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    setHighlight(target);
    const t = setTimeout(() => setHighlight(null), 1600);
    return () => clearTimeout(t);
  }, [ready, target]);

  useLayoutEffect(() => {
    const r = focusReq.current;
    if (!r) return;
    const el = areas.current.get(r.id);
    if (!el) return;
    focusReq.current = null;
    if (document.activeElement !== el) el.focus();
    const p = r.pos === "end" ? el.value.length : r.pos;
    el.setSelectionRange(p, p);
  });

  const cards = useMemo(() => (page ? collectCards(page) : []), [page]);
  const due = useMemo(() => countDue(cards, states), [cards, states]);

  const sectionCounts = useMemo(() => {
    const m = new Map<string, number>();
    if (!page) return m;
    for (const b of page.blocks) if (isHeading(b.text)) m.set(b.id, collectCards(page, b.id).length);
    return m;
  }, [page]);

  if (!ready) return null;
  if (!page)
    return (
      <div className="doc">
        <p className="muted">This page doesn’t exist.</p>
      </div>
    );

  const blocks = page.blocks;

  const onChange = (b: Block, el: HTMLTextAreaElement) => {
    let text = el.value.replace(/[\r\n]+/g, " ");
    if (!isHeading(text)) {
      const n = normalizeArrows(text, el.selectionStart ?? text.length);
      if (n.text !== text) focusReq.current = { id: b.id, pos: n.caret };
      text = n.text;
    }
    commit(blocksRef.current.map((x) => (x.id === b.id ? { ...x, text } : x)));
    if (flash?.id === b.id) setFlash(null);
  };

  const onKeyDown = (b: Block, i: number, e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const list = blocksRef.current;

    if (e.key === "Enter") {
      e.preventDefault();
      if (e.nativeEvent.isComposing) return;
      const p = parseLine(b.text);
      if (p.type === "heading") {
        if (!p.text) return;
      } else if (p.error) {
        if (p.error !== "empty") setFlash({ id: b.id, msg: ERROR_TEXT[p.error], n: Date.now() });
        return;
      }
      const nb: Block = { id: uid(), text: "" };
      const at = list.findIndex((x) => x.id === b.id);
      activate(nb.id, 0, [...list.slice(0, at + 1), nb, ...list.slice(at + 1)]);
      return;
    }

    if (e.key === "Backspace" && b.text === "" && list.length > 1) {
      e.preventDefault();
      const at = list.findIndex((x) => x.id === b.id);
      const rest = list.filter((x) => x.id !== b.id);
      const to = rest[Math.max(0, at - 1)];
      activate(to.id, "end", rest);
      return;
    }

    if (e.key === "ArrowUp" && el.selectionStart === 0 && el.selectionEnd === 0 && i > 0) {
      e.preventDefault();
      activate(list[i - 1].id, "end");
      return;
    }

    if (e.key === "ArrowDown" && el.selectionStart === el.value.length && i < list.length - 1) {
      e.preventDefault();
      activate(list[i + 1].id, "end");
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      el.blur();
    }
  };

  const onPaste = (b: Block, e: ClipboardEvent<HTMLTextAreaElement>) => {
    const raw = e.clipboardData.getData("text/plain");
    if (!/\n/.test(raw)) return;
    e.preventDefault();
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").trimEnd())
      .filter((l) => l.trim());
    if (!lines.length) return;
    const el = e.currentTarget;
    const head = b.text.slice(0, el.selectionStart) + lines[0];
    const tail = b.text.slice(el.selectionEnd);
    const list = blocksRef.current;
    const at = list.findIndex((x) => x.id === b.id);
    const created = lines.slice(1).map((t) => ({ id: uid(), text: clean(t) }));
    const first = { ...b, text: clean(head + (created.length ? "" : tail)) };
    if (created.length && tail.trim()) created[created.length - 1].text = clean(created[created.length - 1].text + tail);
    const next = [...list.slice(0, at), first, ...created, ...list.slice(at + 1)];
    const last = created.length ? created[created.length - 1] : first;
    activate(last.id, "end", next);
  };

  const onBlur = (b: Block) => {
    if (typeof document !== "undefined" && !document.hasFocus()) return;
    if (activeRef.current === b.id) activate(null);
  };

  const clickBelow = (e: React.MouseEvent) => {
    e.preventDefault();
    const list = blocksRef.current;
    const last = list[list.length - 1];
    if (last && isBlank(last.text)) return activate(last.id, "end");
    const nb: Block = { id: uid(), text: "" };
    activate(nb.id, 0, [...list, nb]);
  };

  return (
    <div className="doc">
      <header className="doc-head">
        <input
          ref={titleRef}
          className="doc-title"
          placeholder="Untitled"
          value={page.title}
          onChange={(e) => updatePage(pageId, { title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "ArrowDown") {
              e.preventDefault();
              const first = blocksRef.current[0];
              if (first) activate(first.id, "end");
            }
          }}
        />
        <div className="doc-actions">
          {cards.length > 0 ? (
            <Link href={`/p/${pageId}/practice`} className="pill solid">
              Practice <span className="count">{due}</span>
            </Link>
          ) : (
            <span className="pill solid disabled">Practice</span>
          )}
          <button
            className={`pill ${confirmDelete ? "danger" : "quiet"}`}
            onBlur={() => setConfirmDelete(false)}
            onClick={() => {
              if (!confirmDelete) return setConfirmDelete(true);
              deletePage(pageId);
              const rest = pages.filter((p) => p.id !== pageId);
              router.push(rest.length ? `/p/${rest[0].id}` : "/");
            }}
          >
            {confirmDelete ? "Delete page?" : "Delete"}
          </button>
        </div>
        <div className="doc-meta">
          {cards.length} {cards.length === 1 ? "card" : "cards"}
        </div>
      </header>

      <div className="blocks">
        {blocks.map((b, i) => {
          const isActive = active === b.id;
          const parsed = parseLine(b.text);
          const kindClass = parsed.type === "heading" ? `h${parsed.level}` : "line";
          return (
            <div
              key={b.id}
              id={`b-${b.id}`}
              className={`block ${kindClass} ${isActive ? "active" : ""} ${highlight === b.id ? "flash" : ""}`}
            >
              {isActive ? (
                <>
                  {parsed.type !== "heading" && <span className="bullet" aria-hidden />}
                  <AutoArea
                    key={b.id}
                    value={b.text}
                    className={`input ${kindClass}`}
                    placeholder={i === 0 && blocks.length === 1 ? "# Section, or  A <=> B" : ""}
                    register={(el) => {
                      if (el) areas.current.set(b.id, el);
                      else areas.current.delete(b.id);
                    }}
                    onChange={(el) => onChange(b, el)}
                    onKeyDown={(e) => onKeyDown(b, i, e)}
                    onPaste={(e) => onPaste(b, e)}
                    onBlur={() => onBlur(b)}
                  />
                  {flash?.id === b.id && (
                    <div key={flash.n} className="hint">
                      {flash.msg}
                    </div>
                  )}
                  {parsed.type !== "heading" && b.text.includes("$") && (
                    <div className="preview">
                      <Rendered parsed={parsed} raw={b.text} />
                    </div>
                  )}
                </>
              ) : (
                <div
                  className="view"
                  onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest("a")) return;
                    e.preventDefault();
                    activate(b.id, "end");
                  }}
                >
                  {parsed.type === "heading" ? (
                    <>
                      <span className="heading-text">
                        {parsed.text ? <Tex text={parsed.text} /> : <span className="muted">Untitled section</span>}
                      </span>
                      {(sectionCounts.get(b.id) ?? 0) > 0 && (
                        <Link className="section-practice" href={`/p/${pageId}/practice?s=${b.id}`}>
                          Practice
                        </Link>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="bullet" aria-hidden />
                      <Rendered parsed={parsed} raw={b.text} />
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div className="below" onMouseDown={clickBelow} />
      </div>
    </div>
  );
}

function Rendered({ parsed, raw }: { parsed: Parsed; raw: string }) {
  if (parsed.type === "heading") return <Tex text={parsed.text} />;
  if (parsed.error || !parsed.kind) {
    return (
      <span className={`draft ${parsed.error === "empty" ? "blank" : ""}`}>
        {raw.trim() ? <Tex text={raw} /> : "\u00a0"}
      </span>
    );
  }
  const arrow = DISPLAY_ARROW[parsed.kind];
  if (parsed.parts.length <= 2) {
    return (
      <span className={`cue-row ${parsed.kind}`}>
        <Tex text={parsed.parts[0]} />
        <span className="arrow">{arrow}</span>
        <Tex text={parsed.parts[1]} />
      </span>
    );
  }
  return (
    <span className={`cue-stack ${parsed.kind}`}>
      <span className="cue-first">
        <Tex text={parsed.parts[0]} />
      </span>
      {parsed.parts.slice(1).map((p, i) => (
        <span className="cue-next" key={i}>
          <span className="arrow">{arrow}</span>
          <Tex text={p} />
        </span>
      ))}
    </span>
  );
}

function AutoArea({
  value,
  className,
  placeholder,
  register,
  onChange,
  onKeyDown,
  onPaste,
  onBlur,
}: {
  value: string;
  className: string;
  placeholder?: string;
  register(el: HTMLTextAreaElement | null): void;
  onChange(el: HTMLTextAreaElement): void;
  onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>): void;
  onPaste(e: ClipboardEvent<HTMLTextAreaElement>): void;
  onBlur(): void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = el.scrollHeight + "px";
  }, [value, className]);

  return (
    <textarea
      ref={(el) => {
        ref.current = el;
        register(el);
      }}
      rows={1}
      spellCheck={false}
      className={className}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.currentTarget)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onBlur={onBlur}
    />
  );
}
