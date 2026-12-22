"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent } from "react";
import { collectCards, countDue } from "@/lib/cards";
import { chipDisplay, chipTex, setChipTex } from "@/lib/dom";
import { reorder, useDragList } from "@/lib/drag";
import { indentOf, leadingLevels, maxIndentAfter, normalizeIndents, rebase, shiftIndent, subtree } from "@/lib/outline";
import { uid } from "@/lib/id";
import { DISPLAY_ARROW, ERROR_TEXT, isBlank, isHeading, normalizeArrows, parseLine } from "@/lib/parse";
import { useLatched } from "@/lib/presence";
import { lineHTML } from "@/lib/render";
import { useStore } from "@/lib/store";
import type { Block } from "@/lib/types";
import { LineEditor, cleanPastedLine, type CaretPos, type Level, type LineApi } from "./LineEditor";
import { BlockMenu } from "./BlockMenu";
import { MathPopover, type CloseMode } from "./MathPopover";
import { PageMenu } from "./PageMenu";
import { Tex } from "./Tex";

type CaretReq = { id: string; pos: CaretPos; n: number };
type MathState = { blockId: string; chip: HTMLElement; isNew: boolean; initial: string; display: boolean; n: number };

const HEAD = /^(#{1,3})\s+/;

function split(text: string): { level: Level; body: string } {
  const m = HEAD.exec(text);
  return m ? { level: m[1].length as Level, body: text.slice(m[0].length) } : { level: 0, body: text };
}

function join(level: Level, body: string) {
  return level ? `${"#".repeat(level)} ${body}` : body;
}

function clean(line: string) {
  return isHeading(line) ? line : normalizeArrows(line).text.replace(/^ ([⇔⇒]) /, "$1 ");
}

let nonce = 0;

export function Editor({ pageId }: { pageId: string }) {
  const { pages, sorted, ready, cards: states, updatePage, deletePage } = useStore();
  const page = pages.find((p) => p.id === pageId);
  const router = useRouter();
  const params = useSearchParams();

  const [active, setActive] = useState<string | null>(null);
  const [caret, setCaret] = useState<CaretReq | null>(null);
  const [flash, setFlash] = useState<{ id: string; msg: string; n: number } | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [math, setMathState] = useState<MathState | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [moved, setMoved] = useState<{ ids: string[]; n: number } | null>(null);
  const [announce, setAnnounce] = useState("");
  const gripFocus = useRef<string | null>(null);
  const pop = useLatched(math, 120);

  const activeRef = useRef<string | null>(null);
  const mathRef = useRef<MathState | null>(null);
  const blocksRef = useRef<Block[]>([]);
  const apis = useRef(new Map<string, LineApi>());
  const titleRef = useRef<HTMLTextAreaElement>(null);

  blocksRef.current = page?.blocks ?? [];

  const setMath = (m: MathState | null) => {
    mathRef.current = m;
    setMathState(m);
  };

  const commit = (blocks: Block[]) => {
    const next = normalizeIndents(blocks);
    blocksRef.current = next;
    updatePage(pageId, { blocks: next });
  };

  const activate = (id: string | null, pos: CaretPos = "end", blocks = blocksRef.current) => {
    if (mathRef.current && mathRef.current.blockId !== id) setMath(null);
    let next = blocks.filter((b) => b.id === id || !isBlank(b.text));
    if (!next.length) next = blocks.slice(0, 1);
    if (next.length !== blocks.length || blocks !== blocksRef.current) commit(next);
    activeRef.current = id;
    setActive(id);
    setCaret(id ? { id, pos, n: ++nonce } : null);
  };

  useEffect(() => {
    if (!ready || !page) return;
    if (!page.title && page.blocks.length <= 1 && isBlank(page.blocks[0]?.text ?? "")) titleRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pageId]);

  useEffect(() => {
    const t = titleRef.current;
    if (!t) return;
    t.style.height = "0px";
    t.style.height = t.scrollHeight + "px";
  }, [page?.title, ready]);

  const target = params.get("b");
  useEffect(() => {
    if (!ready || !target) return;
    const el = document.getElementById(`b-${target}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setHighlight(target);
    const t = setTimeout(() => setHighlight(null), 1600);
    return () => clearTimeout(t);
  }, [ready, target]);

  const cards = useMemo(() => (page ? collectCards(page) : []), [page]);
  const due = useMemo(() => countDue(cards, states), [cards, states]);
  const sectionCounts = useMemo(() => {
    const m = new Map<string, number>();
    if (!page) return m;
    for (const b of page.blocks) if (isHeading(b.text)) m.set(b.id, collectCards(page, b.id).length);
    return m;
  }, [page]);

  /** A heading drags its whole section; a cue drags alone. */
  const groupOf = (id: string): string[] => {
    const list = blocksRef.current;
    const at = list.findIndex((b) => b.id === id);
    if (at < 0) return [];
    const { level } = split(list[at].text);
    if (!level) return subtree(list, id);
    const ids = [id];
    for (let i = at + 1; i < list.length; i++) {
      const l = split(list[i].text).level;
      if (l && l <= level) break;
      ids.push(list[i].id);
    }
    return ids;
  };

  const describe = (id: string) => {
    const b = blocksRef.current.find((x) => x.id === id);
    const t = b ? split(b.text).body.replace(/\$[^$]*\$/g, "equation").slice(0, 40) : "";
    return t || "line";
  };

  const moveGroup = (ids: string[], beforeId: string | null) => {
    const list = blocksRef.current;
    const root = indentOf(list.find((b) => b.id === ids[0]));
    const next = rebase(reorder(list, ids, beforeId), ids, root);
    if (next.every((b, i) => b.id === list[i].id && b.indent === list[i].indent)) return null;
    commit(next);
    setMoved({ ids, n: ++nonce });
    const at = next.findIndex((b) => b.id === ids[0]);
    setAnnounce(`Moved “${describe(ids[0])}” to position ${at + 1} of ${next.length}.`);
    return next;
  };

  const moveBy = (id: string, dir: -1 | 1) => {
    const list = blocksRef.current;
    const ids = groupOf(id);
    const start = list.findIndex((b) => b.id === ids[0]);
    const end = start + ids.length;
    if (start < 0) return null;
    const mine = indentOf(list[start]);
    const heading = isHeading(list[start].text);
    if (dir < 0) {
      if (start === 0) return null;
      let k = start - 1;
      if (!heading) while (k > 0 && !isHeading(list[k].text) && indentOf(list[k]) > mine) k--;
      return moveGroup(ids, list[k].id);
    }
    if (end >= list.length) return null;
    const nxt = list[end];
    const span = heading || isHeading(nxt.text) ? groupOf(nxt.id).length : subtree(list, nxt.id).length;
    const skip = !heading && isHeading(nxt.text) ? 1 : span;
    return moveGroup(ids, list[end + skip]?.id ?? null);
  };

  /** Tab / Shift+Tab: the line takes its nested lines with it. */
  const indentBy = (id: string, dir: -1 | 1) => {
    const list = blocksRef.current;
    const at = list.findIndex((b) => b.id === id);
    if (at < 0 || isHeading(list[at].text)) return false;
    const cur = indentOf(list[at]);
    if (dir > 0 && cur + 1 > maxIndentAfter(list[at - 1])) return false;
    if (dir < 0 && cur === 0) return false;
    commit(shiftIndent(list, subtree(list, id), dir));
    setAnnounce(dir > 0 ? `Indented to level ${cur + 1}.` : cur - 1 ? `Outdented to level ${cur - 1}.` : "Outdented.");
    return true;
  };

  const drag = useDragList({
    getEls: () => Array.from(document.querySelectorAll<HTMLElement>(".blocks > .block[data-id]")),
    group: groupOf,
    lane: () => document.querySelector<HTMLElement>(".blocks"),
    onStart: () => {
      setMenuFor(null);
      if (mathRef.current) setMath(null);
      activeRef.current = null;
      setActive(null);
      setCaret(null);
      (document.activeElement as HTMLElement | null)?.blur?.();
    },
    onDrop: (ids, beforeId) => moveGroup(ids, beforeId),
  });

  useEffect(() => {
    const id = gripFocus.current;
    if (!id) return;
    gripFocus.current = null;
    document.querySelector<HTMLElement>(`#b-${id} .grip`)?.focus();
  });

  useEffect(() => {
    if (!moved) return;
    const t = setTimeout(() => setMoved(null), 700);
    return () => clearTimeout(t);
  }, [moved]);

  const closeMath = useCallback((mode: CloseMode, literal: boolean, tgt?: EventTarget | null) => {
    const m = mathRef.current;
    if (!m) return;
    const api = apis.current.get(m.blockId);
    api?.closeMath(m.chip, mode, literal);
    mathRef.current = null;
    setMathState(null);
    if (!mode && tgt instanceof Element) {
      const own = api?.el()?.contains(tgt);
      const handled = tgt.closest(".view, .below");
      if (!own && !handled) {
        activeRef.current = null;
        setActive(null);
        const bs = blocksRef.current;
        const pruned = bs.filter((b) => !isBlank(b.text));
        if (pruned.length && pruned.length !== bs.length) {
          blocksRef.current = pruned;
          updatePage(pageId, { blocks: pruned });
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) return null;
  if (!page)
    return (
      <div className="doc">
        <p className="muted">This page doesn’t exist.</p>
      </div>
    );

  const blocks = page.blocks;
  const indexOf = (id: string) => blocksRef.current.findIndex((b) => b.id === id);

  const setBody = (id: string, level: Level, body: string) => {
    commit(blocksRef.current.map((b) => (b.id === id ? { ...b, text: join(level, body) } : b)));
    if (flash?.id === id) setFlash(null);
  };

  const onEnter = (id: string, level: Level, body: string) => {
    const p = parseLine(join(level, body));
    if (p.type === "heading") {
      if (!p.text) return;
    } else if (p.error === "empty") {
      if (indentBy(id, -1)) return;
      if (!body) return;
    } else if (p.error) {
      setFlash({ id, msg: ERROR_TEXT[p.error], n: Date.now() });
      return;
    }
    const list = blocksRef.current;
    const at = indexOf(id);
    const cur = list[at];
    const after = list[at + 1];
    let indent = level ? 0 : indentOf(cur);
    if (!level && after && !isHeading(after.text) && indentOf(after) > indent) indent += 1;
    const nb: Block = indent ? { id: uid(), text: "", indent } : { id: uid(), text: "" };
    activate(nb.id, 0, [...list.slice(0, at + 1), nb, ...list.slice(at + 1)]);
  };

  const onBackspaceStart = (id: string, level: Level, body: string) => {
    const list = blocksRef.current;
    if (level) {
      commit(list.map((b) => (b.id === id ? { ...b, text: body } : b)));
      return;
    }
    if (indentBy(id, -1)) return;
    const at = indexOf(id);
    if (at > 0) {
      const prev = split(list[at - 1].text);
      const merged = { ...list[at - 1], text: join(prev.level, prev.body + body) };
      const next = list.filter((b) => b.id !== id).map((b) => (b.id === merged.id ? merged : b));
      activate(merged.id, prev.body.length, next);
    } else if (!body && list.length > 1) {
      activate(list[1].id, 0, list.slice(1));
    }
  };

  const onDeleteEnd = (id: string, level: Level, body: string) => {
    const list = blocksRef.current;
    const at = indexOf(id);
    if (at < 0 || at >= list.length - 1) return;
    const nxt = split(list[at + 1].text);
    const merged = { ...list[at], text: join(level, body + nxt.body) };
    const next = list.filter((_, i) => i !== at + 1).map((b) => (b.id === id ? merged : b));
    activate(id, body.length, next);
  };

  const onArrowOut = (id: string, dir: -1 | 1) => {
    const list = blocksRef.current;
    const at = indexOf(id);
    if (dir < 0 && at === 0) {
      activate(null);
      titleRef.current?.focus();
      return;
    }
    const to = list[at + dir];
    if (to) activate(to.id, dir < 0 ? "end" : 0);
  };

  const onBlur = (id: string, e: FocusEvent) => {
    const rt = e.relatedTarget as Element | null;
    if (rt?.closest?.(".math-pop")) return;
    if (!document.hasFocus()) return;
    if (activeRef.current === id && !mathRef.current) activate(null);
  };

  const onPasteLines = (id: string, level: Level, raw: string[], before: string, after: string) => {
    const list = blocksRef.current;
    const at = indexOf(id);
    const rows = raw.filter((l) => cleanPastedLine(l));
    if (!rows.length) return;
    const lines = rows.map(cleanPastedLine);
    const rel = rows.map(leadingLevels);
    const min = Math.min(...rel);
    const base = level ? 0 : indentOf(list[at]);
    const first = { ...list[at], text: clean(join(level, before + lines[0])) };
    const rest: Block[] = lines.slice(1).map((t, i) => {
      const indent = base + rel[i + 1] - min;
      return indent ? { id: uid(), text: clean(t), indent } : { id: uid(), text: clean(t) };
    });
    const last = rest[rest.length - 1];
    const lastBody = split(last.text);
    const caretPos = lastBody.body.length;
    last.text = clean(join(lastBody.level, lastBody.body + after));
    const next = [...list.slice(0, at), first, ...rest, ...list.slice(at + 1)];
    activate(last.id, caretPos, next);
  };

  const onOpenMath = (id: string, chip: HTMLElement, isNew: boolean) => {
    setMath({ blockId: id, chip, isNew, initial: chipTex(chip), display: chipDisplay(chip), n: ++nonce });
  };

  const clickBelow = (e: React.MouseEvent) => {
    e.preventDefault();
    const list = blocksRef.current;
    const last = list[list.length - 1];
    if (last && isBlank(last.text)) return activate(last.id, "end");
    const nb: Block = { id: uid(), text: "" };
    activate(nb.id, 0, [...list, nb]);
  };

  const title = page.title || "Untitled";

  return (
    <>
      <div className="topbar">
        <div className="crumb" title={title}>
          {title}
        </div>
        <div className="top-actions">
          {cards.length > 0 ? (
            <Link href={`/p/${pageId}/practice`} className="btn primary">
              Practice{" "}
              <span className="count" aria-label={`${due} due`}>
                {due}
              </span>
            </Link>
          ) : (
            <span className="btn primary disabled" aria-disabled="true">
              Practice
            </span>
          )}
          <PageMenu
            onDelete={() => {
              deletePage(pageId);
              const rest = sorted.filter((p) => p.id !== pageId);
              router.push(rest.length ? `/p/${rest[0].id}` : "/");
            }}
          />
        </div>
      </div>

      <article className="doc" key={pageId}>
        <header className="doc-head">
          <textarea
            ref={titleRef}
            rows={1}
            className="doc-title"
            placeholder="Untitled"
            aria-label="Page title"
            value={page.title}
            onChange={(e) => updatePage(pageId, { title: e.target.value.replace(/\n/g, " ") })}
            onKeyDown={(e) => {
              if (e.key === "Enter" || (e.key === "ArrowDown" && e.currentTarget.selectionStart === page.title.length)) {
                e.preventDefault();
                const first = blocksRef.current[0];
                if (first) activate(first.id, 0);
              }
            }}
          />
          <div className="doc-meta">
            {cards.length} {cards.length === 1 ? "card" : "cards"}
          </div>
        </header>

        <div className="blocks">
          {blocks.map((b, i) => {
            const isActive = active === b.id;
            const { level, body } = split(b.text);
            const parsed = parseLine(b.text);
            const kind = level ? `h${level}` : "line";
            const indent = level ? 0 : indentOf(b);
            const card = parsed.type === "card" ? parsed : null;
            const orphan = !!card?.lead && (indent === 0 || i === 0);
            const draft = !level && !!card && ((!!card.error && card.error !== "empty") || orphan);
            const cue = !!card?.kind && !card.error && !orphan;
            return (
              <div
                key={b.id}
                id={`b-${b.id}`}
                data-id={b.id}
                className={`block ${kind} ${isActive ? "active" : ""} ${highlight === b.id ? "flash" : ""} ${
                  moved?.ids.includes(b.id) ? "just-moved" : ""
                } ${menuFor === b.id ? "menu-open" : ""} ${draft && !isActive ? "is-draft" : ""} ${
                  card?.lead ? "is-lead" : ""
                }`}
                style={indent ? ({ "--indent": indent } as React.CSSProperties) : undefined}
                title={orphan && !isActive ? "Indent this under a line (Tab) to make it a corollary" : undefined}
              >
                <button
                  type="button"
                  className="grip"
                  aria-label={`Move or delete ${level ? "section" : "line"}`}
                  aria-haspopup="menu"
                  aria-expanded={menuFor === b.id}
                  aria-keyshortcuts="Meta+Shift+ArrowUp Meta+Shift+ArrowDown"
                  onPointerDown={(e) => drag(e, b.id, "handle")}
                  onClick={() => setMenuFor((m) => (m === b.id ? null : b.id))}
                  onKeyDown={(e) => {
                    if ((e.key === "ArrowUp" || e.key === "ArrowDown") && (e.metaKey || e.ctrlKey) && e.shiftKey) {
                      e.preventDefault();
                      gripFocus.current = b.id;
                      moveBy(b.id, e.key === "ArrowUp" ? -1 : 1);
                    }
                  }}
                >
                  <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden>
                    {[3, 8, 13].map((cy) => (
                      <g key={cy}>
                        <circle cx="2.5" cy={cy} r="1.3" fill="currentColor" />
                        <circle cx="7.5" cy={cy} r="1.3" fill="currentColor" />
                      </g>
                    ))}
                  </svg>
                </button>
                {menuFor === b.id && (
                  <BlockMenu
                    heading={!!level}
                    onClose={(refocus) => {
                      setMenuFor(null);
                      if (refocus) document.querySelector<HTMLElement>(`#b-${b.id} .grip`)?.focus();
                    }}
                    onMove={(d) => {
                      setMenuFor(null);
                      gripFocus.current = b.id;
                      moveBy(b.id, d);
                    }}
                    onDelete={() => {
                      setMenuFor(null);
                      const ids = groupOf(b.id).slice(0, 1);
                      let next = blocksRef.current.filter((x) => !ids.includes(x.id));
                      if (!next.length) next = [{ id: uid(), text: "" }];
                      commit(next);
                      setAnnounce("Deleted.");
                    }}
                  />
                )}
                {!level && <span className={`bullet ${cue ? "is-cue" : "is-plain"}`} aria-hidden />}
                {isActive ? (
                  <>
                    <LineEditor
                      value={body}
                      level={level}
                      label={level ? `Heading ${level}` : "Cue"}
                      placeholder={level ? "Heading" : "A <=> B, or A => B"}
                      describedBy={flash?.id === b.id ? `hint-${b.id}` : undefined}
                      caret={caret?.id === b.id ? caret : null}
                      apiRef={(api) => {
                        if (api) apis.current.set(b.id, api);
                        else apis.current.delete(b.id);
                      }}
                      onChange={(nb) => setBody(b.id, split(blocksRef.current[indexOf(b.id)]?.text ?? "").level, nb)}
                      onLevel={(lv, nb) => setBody(b.id, lv, nb)}
                      onEnter={(nb) => onEnter(b.id, split(blocksRef.current[indexOf(b.id)]?.text ?? "").level, nb)}
                      onBackspaceStart={(nb) =>
                        onBackspaceStart(b.id, split(blocksRef.current[indexOf(b.id)]?.text ?? "").level, nb)
                      }
                      onDeleteEnd={(nb) => onDeleteEnd(b.id, split(blocksRef.current[indexOf(b.id)]?.text ?? "").level, nb)}
                      onArrowOut={(d) => onArrowOut(b.id, d)}
                      onIndent={(d) => indentBy(b.id, d)}
                      onMove={(d, c) => {
                        const next = moveBy(b.id, d);
                        if (next) activate(b.id, c, next);
                      }}
                      onBlur={(e) => onBlur(b.id, e)}
                      onPasteLines={(ls, be, af) =>
                        onPasteLines(b.id, split(blocksRef.current[indexOf(b.id)]?.text ?? "").level, ls, be, af)
                      }
                      onOpenMath={(chip, isNew) => onOpenMath(b.id, chip, isNew)}
                    />
                    {flash?.id === b.id && (
                      <div key={flash.n} id={`hint-${b.id}`} className="hint" role="status">
                        {flash.msg}
                      </div>
                    )}
                  </>
                ) : (
                  <BlockView
                    level={level}
                    body={body}
                    index={i}
                    practiceHref={(sectionCounts.get(b.id) ?? 0) > 0 ? `/p/${pageId}/practice?s=${b.id}` : null}
                    onActivate={(pos) => activate(b.id, pos)}
                  />
                )}
              </div>
            );
          })}
          <div className="below" onMouseDown={clickBelow} aria-hidden />
          <div className="sr-only" aria-live="polite">
            {announce}
          </div>
        </div>
      </article>

      {pop.item && (
        <MathPopover
          key={pop.item.n}
          chip={pop.item.chip}
          initial={pop.item.initial}
          initialDisplay={pop.item.display}
          isNew={pop.item.isNew}
          closing={pop.closing}
          onChange={(tex, display) => {
            const m = mathRef.current;
            if (!m) return;
            setChipTex(m.chip, tex, display);
            apis.current.get(m.blockId)?.sync();
          }}
          onClose={closeMath}
        />
      )}
    </>
  );
}

function BlockView({
  level,
  body,
  practiceHref,
  onActivate,
}: {
  level: Level;
  body: string;
  index: number;
  practiceHref: string | null;
  onActivate(pos: CaretPos): void;
}) {
  const common = {
    className: "view",
    tabIndex: 0,
    onMouseDown: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("a")) return;
      e.preventDefault();
      onActivate({ x: e.clientX, y: e.clientY });
    },
    onFocus: (e: React.FocusEvent) => {
      if (e.target === e.currentTarget) onActivate("end");
    },
  };

  if (level) {
    const H = (["h2", "h3", "h4"] as const)[level - 1];
    return (
      <H {...common}>
        <span className="heading-text">
          {body.trim() ? <Tex text={body} /> : <span className="muted">Heading</span>}
        </span>
        {practiceHref && (
          <Link className="section-practice" href={practiceHref} tabIndex={0}>
            Practice
          </Link>
        )}
      </H>
    );
  }

  const parsed = parseLine(body);
  if (parsed.type === "card" && !parsed.error && parsed.kind && !parsed.lead && parsed.parts.length > 2) {
    const arrow = DISPLAY_ARROW[parsed.kind];
    return (
      <div {...common}>
        <span className="cue-stack">
          <span className="cue-first">
            <Tex text={parsed.parts[0]} />
          </span>
          {parsed.parts.slice(1).map((p, i) => (
            <span className="cue-next" key={i}>
              <span className="arr" role="img" aria-label={parsed.kind === "iff" ? "if and only if" : "implies"}>
                {arrow}
              </span>
              <Tex text={p} />
            </span>
          ))}
        </span>
      </div>
    );
  }

  const html = lineHTML(normalizeArrows(body).text);
  return (
    <div {...common}>
      {body.trim() ? <span className="tex" dangerouslySetInnerHTML={{ __html: html }} /> : "\u00a0"}
    </div>
  );
}
