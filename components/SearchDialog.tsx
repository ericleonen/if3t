"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseLine } from "@/lib/parse";
import { useStore } from "@/lib/store";
import { Dialog } from "./Dialog";
import { Tex } from "./Tex";

type Hit = { key: string; pageId: string; blockId?: string; title: string; line?: string; heading?: number };

export function SearchDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const { pages } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
    }
  }, [open]);

  const hits = useMemo<Hit[]>(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const match = (s: string) => {
      const l = s.toLowerCase();
      return terms.every((t) => l.includes(t));
    };
    const out: Hit[] = [];
    for (const p of pages) {
      const title = p.title || "Untitled";
      if (!terms.length || match(title)) out.push({ key: p.id, pageId: p.id, title });
    }
    if (terms.length) {
      for (const p of pages) {
        for (const b of p.blocks) {
          if (!b.text.trim() || !match(b.text)) continue;
          const parsed = parseLine(b.text);
          out.push({
            key: b.id,
            pageId: p.id,
            blockId: b.id,
            title: p.title || "Untitled",
            line: parsed.type === "heading" ? parsed.text : b.text,
            heading: parsed.type === "heading" ? parsed.level : undefined,
          });
          if (out.length > 60) break;
        }
      }
    }
    return out;
  }, [pages, q]);

  useEffect(() => setSel(0), [q]);

  useEffect(() => {
    list.current?.children[sel]?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const go = (h: Hit | undefined) => {
    if (!h) return;
    onClose();
    router.push(h.blockId ? `/p/${h.pageId}?b=${h.blockId}` : `/p/${h.pageId}`);
  };

  return (
    <Dialog open={open} onClose={onClose} className="search" label="Search">
      <input
        ref={input}
        data-autofocus
        className="search-input"
        placeholder="Search pages"
        role="combobox"
        aria-label="Search pages"
        aria-expanded={hits.length > 0}
        aria-controls="search-results"
        aria-activedescendant={hits[sel] ? `hit-${hits[sel].key}` : undefined}
        aria-autocomplete="list"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSel((s) => Math.min(hits.length - 1, s + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSel((s) => Math.max(0, s - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(hits[sel]);
          }
        }}
      />
      <ul className="hits" ref={list} id="search-results" role="listbox" aria-label="Results">
        {hits.map((h, i) => (
          <li
            key={h.key}
            id={`hit-${h.key}`}
            role="option"
            aria-selected={i === sel}
            className={i === sel ? "on" : undefined}
            onMouseEnter={() => setSel(i)}
            onMouseDown={(e) => {
              e.preventDefault();
              go(h);
            }}
          >
            {h.line ? (
              <>
                <span className={`hit-line ${h.heading ? "is-heading" : ""}`}>
                  <Tex text={h.line} />
                </span>
                <span className="hit-page">{h.title}</span>
              </>
            ) : (
              <span className="hit-title">{h.title}</span>
            )}
          </li>
        ))}
        {!hits.length && (
          <li className="empty" role="presentation">
            No matches
          </li>
        )}
      </ul>
    </Dialog>
  );
}
