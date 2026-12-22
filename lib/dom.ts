import { renderMath, ZW } from "./render";

const WRAP: Record<string, string> = { B: "**", STRONG: "**", I: "*", EM: "*", CODE: "`" };

function enc(ch: string) {
  if (ch === ZW) return "";
  if (ch === "$") return "\\$";
  if (ch === "\u00a0" || ch === "\n") return " ";
  return ch;
}

export type Point = { node: Node; offset: number };

export function isAtom(n: Node | null | undefined): boolean {
  return !!n && n.nodeType === 1 && (n as HTMLElement).hasAttribute("data-src");
}

export function selPoint(root: HTMLElement): Point | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!root.contains(r.startContainer)) return null;
  return { node: r.startContainer, offset: r.startOffset };
}

/** DOM → source string, with the caret mapped to a string offset. */
export function serialize(root: HTMLElement, at?: Point | null): { text: string; caret: number } {
  let s = "";
  let caret = -1;
  const mark = (n: Node, i: number) => {
    if (at && caret < 0 && at.node === n && at.offset === i) caret = s.length;
  };
  const kids = (el: Node) => {
    el.childNodes.forEach((c, i) => {
      mark(el, i);
      visit(c);
    });
    mark(el, el.childNodes.length);
  };
  const visit = (n: Node) => {
    if (n.nodeType === 3) {
      const t = n.nodeValue ?? "";
      for (let i = 0; i < t.length; i++) {
        mark(n, i);
        s += enc(t[i]);
      }
      mark(n, t.length);
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as HTMLElement;
    if (isAtom(el)) {
      s += el.getAttribute("data-src") ?? "";
      if (at && caret < 0 && el.contains(at.node)) caret = s.length;
      return;
    }
    if (el.tagName === "BR") return;
    const w = WRAP[el.tagName] ?? "";
    const start = s.length;
    s += w;
    kids(el);
    if (s.length === start + w.length) {
      s = s.slice(0, start);
      if (caret > start) caret = start;
    } else s += w;
  };
  kids(root);
  return { text: s, caret: caret < 0 ? s.length : caret };
}

/** String offset → caret position in the DOM. */
export function placeCaret(root: HTMLElement, target: number) {
  let pos = 0;
  let res: [Node, number] | null = null;
  const visit = (n: Node): boolean => {
    if (n.nodeType === 3) {
      const t = n.nodeValue ?? "";
      for (let i = 0; i < t.length; i++) {
        if (pos >= target) {
          res = [n, i];
          return true;
        }
        pos += enc(t[i]).length;
      }
      if (pos >= target) {
        res = [n, t.length];
        return true;
      }
      return false;
    }
    if (n.nodeType !== 1) return false;
    const el = n as HTMLElement;
    if (isAtom(el)) {
      if (pos >= target && el.parentNode) {
        res = [el.parentNode, Array.prototype.indexOf.call(el.parentNode.childNodes, el)];
        return true;
      }
      pos += (el.getAttribute("data-src") ?? "").length;
      return false;
    }
    const w = (WRAP[el.tagName] ?? "").length;
    pos += w;
    for (const c of Array.from(el.childNodes)) if (visit(c)) return true;
    pos += w;
    return false;
  };
  for (const c of Array.from(root.childNodes)) if (visit(c)) break;

  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  if (res) r.setStart(res[0], res[1]);
  else {
    r.selectNodeContents(root);
    r.collapse(false);
  }
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}

export function setCaret(node: Node, offset: number) {
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  r.setStart(node, offset);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}

export function caretAfter(atom: Node) {
  const n = atom.nextSibling;
  if (n && n.nodeType === 3) setCaret(n, 0);
  else if (atom.parentNode) setCaret(atom.parentNode, Array.prototype.indexOf.call(atom.parentNode.childNodes, atom) + 1);
}

export function caretBefore(atom: Node) {
  const n = atom.previousSibling;
  if (n && n.nodeType === 3) setCaret(n, (n.nodeValue ?? "").length);
  else if (atom.parentNode) setCaret(atom.parentNode, Array.prototype.indexOf.call(atom.parentNode.childNodes, atom));
}

/** Guarantees a text node on both sides of every atom so the caret can sit there. */
export function ensureZw(root: HTMLElement) {
  root.querySelectorAll("[data-src]").forEach((a) => {
    const p = a.previousSibling;
    const n = a.nextSibling;
    if (!p || p.nodeType !== 3 || !p.nodeValue) a.parentNode?.insertBefore(document.createTextNode(ZW), a);
    if (!n || n.nodeType !== 3 || !n.nodeValue) a.parentNode?.insertBefore(document.createTextNode(ZW), a.nextSibling);
  });
}

/** True when a zero-width spacer shares a text node with real text (it would cost an extra arrow press). */
export function hasStaleZw(root: HTMLElement) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const v = n.nodeValue ?? "";
    if (v.includes(ZW) && v.replaceAll(ZW, "") !== "") return true;
  }
  return false;
}

function step(n: Node, dir: -1 | 1, root: Node): Node | null {
  let cur: Node | null = n;
  while (cur && cur !== root) {
    const s = dir < 0 ? cur.previousSibling : cur.nextSibling;
    if (s) return s;
    cur = cur.parentNode;
  }
  return null;
}

/** The atom directly before (dir = -1) or after (dir = 1) the caret, ignoring zero-width spaces. */
export function atomAdjacent(root: HTMLElement, at: Point, dir: -1 | 1): HTMLElement | null {
  let node: Node | null;
  if (at.node.nodeType === 3) {
    const t = at.node.nodeValue ?? "";
    const side = dir < 0 ? t.slice(0, at.offset) : t.slice(at.offset);
    if (side.replaceAll(ZW, "") !== "") return null;
    node = step(at.node, dir, root);
  } else {
    const kids = at.node.childNodes;
    node = (dir < 0 ? kids[at.offset - 1] : kids[at.offset]) ?? (at.node === root ? null : step(at.node, dir, root));
  }
  while (node) {
    if (isAtom(node)) return node as HTMLElement;
    if (node.nodeType === 3) {
      if ((node.nodeValue ?? "").replaceAll(ZW, "") !== "") return null;
      node = step(node, dir, root);
    } else if (node.nodeType === 1 && (node as HTMLElement).tagName !== "BR") {
      node = (dir < 0 ? node.lastChild : node.firstChild) ?? step(node, dir, root);
    } else node = step(node, dir, root);
  }
  return null;
}

export function rangeFromPoint(x: number, y: number): Range | null {
  const d = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    if (!p) return null;
    const r = document.createRange();
    r.setStart(p.offsetNode, p.offset);
    r.collapse(true);
    return r;
  }
  return d.caretRangeFromPoint?.(x, y) ?? null;
}

export function makeMathChip(display = false): HTMLElement {
  const chip = document.createElement("span");
  chip.className = display ? "m display empty" : "m empty";
  chip.contentEditable = "false";
  chip.setAttribute("data-src", "");
  chip.setAttribute("role", "img");
  chip.setAttribute("aria-label", "equation");
  return chip;
}

export function chipDisplay(chip: HTMLElement) {
  return chip.classList.contains("display");
}

export function setChipTex(chip: HTMLElement, tex: string, display = chipDisplay(chip)) {
  const d = display ? "$$" : "$";
  chip.setAttribute("data-src", tex ? `${d}${tex}${d}` : "");
  chip.setAttribute("aria-label", tex || "equation");
  chip.classList.toggle("empty", !tex);
  chip.classList.toggle("display", display);
  chip.innerHTML = tex ? renderMath(tex, display) : "";
}

export function chipTex(chip: HTMLElement) {
  const src = chip.getAttribute("data-src") ?? "";
  const d = src.startsWith("$$") ? 2 : src.startsWith("$") ? 1 : 0;
  return d ? src.slice(d, -d) : "";
}
