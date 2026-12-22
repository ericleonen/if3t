import katex from "katex";
import { segments } from "./parse";

export const ZW = "\u200B";

const GLYPH: Record<string, string> = { "⇔": "⟺", "⇒": "⟹" };
const SPOKEN: Record<string, string> = { "⇔": "if and only if", "⇒": "implies" };

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderMath(tex: string, display = false): string {
  try {
    return katex.renderToString(display ? tex : "\\displaystyle " + tex, {
      throwOnError: false,
      displayMode: display,
      strict: "ignore",
      output: "htmlAndMathml",
    });
  } catch {
    return `<span class="tex-error">${escapeHtml(tex)}</span>`;
  }
}

export function texError(tex: string): string | null {
  try {
    katex.renderToString(tex, { throwOnError: true, strict: "ignore" });
    return null;
  } catch (e) {
    const msg = (e as Error).message.replace(/^KaTeX parse error:\s*/, "");
    return msg.length > 90 ? msg.slice(0, 88) + "…" : msg;
  }
}

function prose(s: string) {
  return s
    .split(/(`[^`]+`)/)
    .map((piece, i) => {
      if (i % 2 === 1) return `<code>${escapeHtml(piece.slice(1, -1))}</code>`;
      return escapeHtml(piece)
        .replace(/\\\$/g, "$")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>")
        .replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<em>$2</em>");
    })
    .join("");
}

function mathChip(tex: string, src: string, editable: boolean) {
  const display = src.startsWith("$$");
  const cls = display ? "m display" : "m";
  if (!editable) return `<span class="${cls}">${renderMath(tex, display)}</span>`;
  return `<span class="${cls}" contenteditable="false" data-src="${escapeHtml(src)}" role="img" aria-label="${escapeHtml(
    tex,
  )}">${renderMath(tex, display)}</span>`;
}

function arrowChip(ch: string, src: string, editable: boolean) {
  const attrs = editable ? ` contenteditable="false" data-src="${src}"` : "";
  return `<span class="arr"${attrs} role="img" aria-label="${SPOKEN[ch]}">${GLYPH[ch]}</span>`;
}

const cache = new Map<string, string>();

/**
 * One line of text → HTML. Math and arrows become atoms; in editable mode they carry
 * their source in data-src and get zero-width spaces around them so the caret can land.
 */
export function lineHTML(text: string, opts: { editable?: boolean } = {}): string {
  const ed = !!opts.editable;
  const key = (ed ? "e\u0000" : "v\u0000") + text;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const parts: { atom: boolean; html: string }[] = [];
  for (const s of segments(text)) {
    const chunk = text.slice(s.start, s.end);
    if (s.math && s.closed) {
      const d = chunk.startsWith("$$") ? 2 : 1;
      parts.push({ atom: true, html: mathChip(chunk.slice(d, -d), chunk, ed) });
      continue;
    }
    if (s.math) {
      parts.push({ atom: false, html: escapeHtml(chunk) });
      continue;
    }
    const re = / ?([⇔⇒]) ?/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(chunk))) {
      if (m.index > last) parts.push({ atom: false, html: prose(chunk.slice(last, m.index)) });
      parts.push({ atom: true, html: arrowChip(m[1], m[0], ed) });
      last = m.index + m[0].length;
    }
    if (last < chunk.length) parts.push({ atom: false, html: prose(chunk.slice(last)) });
  }

  let html = "";
  if (ed) {
    parts.forEach((p, i) => {
      if (p.atom && (i === 0 || parts[i - 1].atom)) html += ZW;
      html += p.html;
    });
    if (parts.length && parts[parts.length - 1].atom) html += ZW;
  } else {
    html = parts.map((p) => p.html).join("");
  }

  if (cache.size > 3000) cache.clear();
  cache.set(key, html);
  return html;
}

export function renderInline(text: string) {
  return lineHTML(text);
}
