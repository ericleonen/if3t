"use client";

import { useEffect, useRef, useState } from "react";

/** Keeps something mounted for `ms` after it closes so it can animate out. */
export function usePresence(open: boolean, ms = 160) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const t = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(t);
  }, [open, ms]);
  return { mounted: open || mounted, closing: !open && mounted };
}

/** Same, for a value that is null when closed; the last value stays visible while exiting. */
export function useLatched<T>(value: T | null, ms = 140) {
  const last = useRef<T | null>(value);
  if (value) last.current = value;
  const { mounted, closing } = usePresence(!!value, ms);
  return { item: mounted ? (value ?? last.current) : null, closing };
}

export function useMedia(query: string) {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}
