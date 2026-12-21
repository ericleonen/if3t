import katex from "katex";
import { segments } from "./parse";

const cache = new Map<string, string>();

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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
        .replace(/(^|[^\w])_([^_\s][^_]*?)_(?!\w)/g, "$1<em>$2</em>")
        .replace(/[⇔⟺]/g, '<span class="arrow">⟺</span>')
        .replace(/[⇒⟹]/g, '<span class="arrow">⟹</span>');
    })
    .join("");
}

function math(src: string) {
  try {
    return katex.renderToString("\\displaystyle " + src, {
      throwOnError: false,
      displayMode: false,
      strict: "ignore",
      output: "html",
    });
  } catch {
    return `<span class="tex-error">${escapeHtml(src)}</span>`;
  }
}

/** Inline markdown + $…$ math, always in display style. */
export function renderInline(text: string): string {
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  let html = "";
  for (const s of segments(text)) {
    const chunk = text.slice(s.start, s.end);
    if (!s.math) html += prose(chunk);
    else if (!s.closed) html += `<span class="tex-open">${escapeHtml(chunk)}</span>`;
    else {
      const d = chunk.startsWith("$$") ? 2 : 1;
      html += math(chunk.slice(d, -d));
    }
  }
  if (cache.size > 2000) cache.clear();
  cache.set(text, html);
  return html;
}
