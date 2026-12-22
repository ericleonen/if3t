export type Kind = "iff" | "then";

export const ARROW: Record<Kind, string> = { iff: "⇔", then: "⇒" };
export const DISPLAY_ARROW: Record<Kind, string> = { iff: "⟺", then: "⟹" };

const KIND_OF: Record<string, Kind> = {
  "<=>": "iff",
  "<->": "iff",
  "<>": "iff",
  "==": "iff",
  "⇔": "iff",
  "⟺": "iff",
  "↔": "iff",
  "=>": "then",
  ">>": "then",
  "->": "then",
  "⇒": "then",
  "⟹": "then",
  "→": "then",
};

// Longest alternatives first so "<=>" wins over "=>".
const TOKEN_SRC = String.raw`\s*(<=>|<->|<>|==|=>|>>|->|⇔|⇒|⟺|⟹|↔|→)\s*`;

export type Segment = { math: boolean; closed: boolean; start: number; end: number };

/** Splits text into prose and $…$ / $$…$$ math segments. Math segments include their delimiters. */
export function segments(text: string): Segment[] {
  const out: Segment[] = [];
  let i = 0;
  let start = 0;
  let delim = "";
  while (i < text.length) {
    const c = text[i];
    if (c === "\\") {
      i += 2;
      continue;
    }
    if (c === "$") {
      if (!delim) {
        if (i > start) out.push({ math: false, closed: true, start, end: i });
        delim = text[i + 1] === "$" ? "$$" : "$";
        start = i;
        i += delim.length;
        continue;
      }
      if (text.startsWith(delim, i)) {
        i += delim.length;
        out.push({ math: true, closed: true, start, end: i });
        start = i;
        delim = "";
        continue;
      }
    }
    i++;
  }
  if (start < text.length) out.push({ math: !!delim, closed: !delim, start, end: text.length });
  return out;
}

/** Replaces arrow shortcuts outside of math with ⇔ / ⇒, keeping the caret in place. */
export function normalizeArrows(text: string, caret = text.length): { text: string; caret: number } {
  let out = "";
  let at = -1;
  const place = (from: number, to: number, base: number) => {
    if (at < 0 && caret >= from && caret <= to) at = base + (caret - from);
  };
  for (const s of segments(text)) {
    const chunk = text.slice(s.start, s.end);
    if (s.math) {
      place(s.start, s.end, out.length);
      out += chunk;
      continue;
    }
    const re = new RegExp(TOKEN_SRC, "g");
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(chunk))) {
      const from = s.start + last;
      const tokenAt = s.start + m.index;
      place(from, tokenAt, out.length);
      out += chunk.slice(last, m.index);
      const rep = ` ${ARROW[KIND_OF[m[1]]]} `;
      if (at < 0 && caret > tokenAt && caret < tokenAt + m[0].length) at = out.length + rep.length;
      out += rep;
      last = m.index + m[0].length;
    }
    place(s.start + last, s.end, out.length);
    out += chunk.slice(last);
  }
  return { text: out, caret: at < 0 ? out.length : at };
}

export type CardError = "empty" | "mixed" | "blank";

/**
 * A line is plain (kind null, no error), a cue (kind set), or broken (error).
 * `lead` marks a line that starts with an arrow: its first cue is the line it is nested under.
 */
export type Parsed =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "card"; kind: Kind | null; parts: string[]; lead?: boolean; error?: CardError };

const HEADING = /^(#{1,3})\s+(.*)$/;

export function isHeading(text: string) {
  return HEADING.test(text);
}

export function isBlank(text: string) {
  return text.replace(/^#{1,3}\s*/, "").trim() === "";
}

export function parseLine(raw: string): Parsed {
  const h = HEADING.exec(raw);
  if (h) return { type: "heading", level: h[1].length as 1 | 2 | 3, text: h[2].trim() };

  const text = normalizeArrows(raw).text;
  if (!text.trim()) return { type: "card", kind: null, parts: [], error: "empty" };

  const parts: string[] = [];
  const kinds = new Set<Kind>();
  let cur = "";
  for (const s of segments(text)) {
    const chunk = text.slice(s.start, s.end);
    if (s.math) {
      cur += chunk;
      continue;
    }
    const pieces = chunk.split(/\s*([⇔⇒])\s*/);
    pieces.forEach((p, i) => {
      if (i % 2 === 0) cur += p;
      else {
        kinds.add(p === "⇔" ? "iff" : "then");
        parts.push(cur.trim());
        cur = "";
      }
    });
  }
  parts.push(cur.trim());

  if (kinds.size === 0) return { type: "card", kind: null, parts };
  if (kinds.size > 1) return { type: "card", kind: null, parts, error: "mixed" };
  const kind = [...kinds][0];
  const lead = parts[0] === "" && parts.length > 1;
  if (lead) parts.shift();
  if (parts.some((p) => !p)) return { type: "card", kind, parts, lead, error: "blank" };
  return { type: "card", kind, parts, lead };
}

export const ERROR_TEXT: Record<CardError, string> = {
  empty: "",
  mixed: "one kind of arrow per line",
  blank: "empty cue",
};
