"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { collectCards, sectionTitle, type Card } from "@/lib/cards";
import { DISPLAY_ARROW } from "@/lib/parse";
import { buildQueue, freshState, schedule } from "@/lib/srs";
import { useStore } from "@/lib/store";
import type { CardState, Rating } from "@/lib/types";
import { Tex } from "./Tex";

type Item = { id: string; card: Card; given: number[]; hidden: number[] };

function shuffle<T>(a: T[]) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

function makeItem(card: Card, state?: CardState): Item {
  const level = Math.min(Math.max(1, state?.level ?? 1), card.maxLevel);
  const id = `${card.key}:${Math.random().toString(36).slice(2, 7)}`;
  if (card.kind === "iff") {
    const others = shuffle(card.parts.map((_, i) => i).filter((i) => i !== card.anchor));
    const hidden = others.slice(0, level).sort((a, b) => a - b);
    const given = [card.anchor, ...others.slice(level)].sort((a, b) => a - b);
    return { id, card, given, hidden };
  }
  const given = Array.from({ length: card.anchor }, (_, i) => i);
  const hidden = Array.from({ length: level }, (_, i) => card.anchor + i);
  return { id, card, given, hidden };
}

const RATINGS: { r: Rating; label: string; key: string }[] = [
  { r: "bad", label: "Bad", key: "1" },
  { r: "ok", label: "Ok", key: "2" },
  { r: "good", label: "Good", key: "3" },
];

export function Practice({ pageId, sectionId }: { pageId: string; sectionId: string | null }) {
  const { ready, pages, cards: states, settings, recordReview } = useStore();
  const router = useRouter();
  const page = pages.find((p) => p.id === pageId);

  const [queue, setQueue] = useState<Item[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  const [tally, setTally] = useState<Record<Rating, number>>({ bad: 0, ok: 0, good: 0 });
  const statesRef = useRef(states);
  statesRef.current = states;

  const start = useCallback(() => {
    if (!page) return;
    const cards = collectCards(page, sectionId);
    const s = statesRef.current;
    setQueue(buildQueue(cards, s, settings.sessionSize).map((c) => makeItem(c, s[c.key])));
    setRevealed(false);
    setDone(0);
    setTally({ bad: 0, ok: 0, good: 0 });
  }, [page, sectionId, settings.sessionSize]);

  const started = useRef(false);
  useEffect(() => {
    if (!ready || started.current || !page) return;
    started.current = true;
    start();
  }, [ready, page, start]);

  const current = queue?.[0];
  const backHref = sectionId ? `/p/${pageId}?b=${sectionId}` : `/p/${pageId}`;

  const rate = useCallback(
    (r: Rating) => {
      if (!queue || !current) return;
      const prev = statesRef.current[current.card.key] ?? freshState(current.card);
      const next = schedule(prev, r, current.card.maxLevel);
      recordReview(next);
      let rest = queue.slice(1);
      if (r === "bad") {
        const at = Math.min(rest.length, 2 + Math.floor(Math.random() * 3));
        rest = [...rest.slice(0, at), makeItem(current.card, next), ...rest.slice(at)];
      }
      setQueue(rest);
      setRevealed(false);
      setDone((d) => d + 1);
      setTally((t) => ({ ...t, [r]: t[r] + 1 }));
    },
    [queue, current, recordReview],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        router.push(backHref);
        return;
      }
      if (!current) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
        return;
      }
      if (revealed) {
        const hit = RATINGS.find((x) => x.key === e.key);
        if (hit) {
          e.preventDefault();
          rate(hit.r);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, revealed, rate, router, backHref]);

  if (!ready) return null;
  if (!page)
    return (
      <main className="practice">
        <p className="muted center">This page doesn’t exist.</p>
      </main>
    );

  const scope = sectionTitle(page, sectionId);
  const total = done + (queue?.length ?? 0);
  const progress = total ? done / total : 0;

  return (
    <main className="practice">
      <div
        className="bar"
        role="progressbar"
        aria-label="Session progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div className="bar-fill" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <header className="practice-head">
        <Link href={backHref} className="back" aria-label={`Back to ${page.title || "Untitled"}`}>
          <span aria-hidden>←</span> {page.title || "Untitled"}
          {scope && <span className="scope"> / {scope}</span>}
        </Link>
        {queue && queue.length > 0 && (
          <span className="tally-mini">
            {done} / {total}
          </span>
        )}
      </header>

      {queue && current ? (
        <section className="stage" key={current.id}>
          <div className="crumbs">{current.card.path.join("  ·  ")}</div>
          {current.card.context.length > 0 && (
            <ol className="context" aria-label="Context">
              {current.card.context.map((c, i) => (
                <li key={i} style={{ "--d": i } as React.CSSProperties}>
                  <Tex text={c} />
                </li>
              ))}
            </ol>
          )}
          <Prompt item={current} revealed={revealed} onReveal={() => setRevealed(true)} />
          <div className="sr-only" aria-live="polite">
            {revealed ? "Answer shown. Rate it bad, ok, or good." : `Card ${done + 1} of ${total}.`}
          </div>
          <div className="controls">
            {!revealed ? (
              <button className="btn primary large" onClick={() => setRevealed(true)} aria-keyshortcuts="Space">
                Reveal <kbd>space</kbd>
              </button>
            ) : (
              <div className="ratings" role="group" aria-label="Rate your recall">
                {RATINGS.map((x) => (
                  <button key={x.r} className={`rate ${x.r}`} onClick={() => rate(x.r)} aria-keyshortcuts={x.key}>
                    {x.label} <kbd>{x.key}</kbd>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : queue ? (
        <section className="stage end">
          {total === 0 ? (
            <p className="muted">Nothing to practice here yet.</p>
          ) : (
            <>
              <h1 className="end-title">Done.</h1>
              <div className="tally">
                {RATINGS.map((x) => (
                  <div key={x.r} className={`tally-cell ${x.r}`}>
                    <span className="n">{tally[x.r]}</span>
                    <span className="l">{x.label}</span>
                  </div>
                ))}
              </div>
              <div className="row-buttons center">
                <button className="btn primary" onClick={start}>
                  Again
                </button>
                <Link className="btn" href={backHref}>
                  Back to page
                </Link>
              </div>
            </>
          )}
        </section>
      ) : null}
    </main>
  );
}

function Prompt({ item, revealed, onReveal }: { item: Item; revealed: boolean; onReveal(): void }) {
  const { card, given, hidden } = item;
  const arrow = DISPLAY_ARROW[card.kind];
  const seq: { i: number; hidden: boolean }[] = [
    ...given.map((i) => ({ i, hidden: false })),
    ...hidden.map((i) => ({ i, hidden: true })),
  ];
  return (
    <div className={`prompt ${card.kind}`}>
      {seq.map((s, k) => (
        <Fragment key={s.i}>
          {k > 0 && (
            <div className="prompt-arrow" role="img" aria-label={card.kind === "iff" ? "if and only if" : "implies"}>
              {arrow}
            </div>
          )}
          {s.hidden ? (
            revealed ? (
              <div className="slot open">
                <Tex text={card.parts[s.i]} />
              </div>
            ) : (
              <button className="slot" onClick={onReveal} aria-label="Hidden cue. Reveal.">
                <span className="q" aria-hidden>
                  ?
                </span>
              </button>
            )
          ) : (
            <div className="cue">
              <Tex text={card.parts[s.i]} />
            </div>
          )}
        </Fragment>
      ))}
    </div>
  );
}
