# if3t

If this, then that. Cues for mathematics.

```
npm install
npm run dev
```

## Writing

- Type `# `, `## ` or `### ` at the start of a line for a section. Backspace at its start turns it back into a cue.
- A line with an **iff** (`<=>` `<>` `==` `<->`) or a **then** (`=>` `>>` `->`) is a card; one kind of arrow per line. A line without an arrow is a plain note.
- Tab nests a line under the one above (Shift+Tab, or Enter on an empty line, to come back out). Nested lines show everything above them as context in practice.
- A nested line that *starts* with an arrow is a corollary of its parent: `⇒ C` asks parent ⇒ C; `⇔ C` asks both ways.
- Arrows are single characters: one backspace removes one.
- `$` opens an equation popover; type LaTeX, then `$`, Enter or Esc to close. Click an equation to edit it. Backspace selects an equation, a second backspace deletes it.
- `$$` (or the popover’s Block toggle) makes a centred block equation. `\$` types a literal dollar sign.
- Drag the ⋮⋮ handle left of a line to move it; dragging a heading moves its whole section. Click the handle for Move up / Move down / Delete, or use ⇧⌘↑ / ⇧⌘↓ (Ctrl⇧ on Windows) while editing.
- Pages in the sidebar drag the same way (press and hold on touch), or ⇧⌘↑ / ⇧⌘↓ on a focused page.
- `⌘B` / `⌘I` for bold and italic. Pasting several lines splits them into separate cues.

## Practice

- iff with n cues → n cards: given one cue, recall the rest.
- then with n cues → n − 1 cards: given the chain so far, recall what follows.
- Each card starts by asking for one cue. Good ratings raise how many you must produce; bad ratings lower it.
- Scheduling is in `lib/srs.ts` (an SM‑2 variant plus jitter).

## Storage

All persistence goes through the `Repository` interface in `lib/repo/types.ts`.
`lib/repo/index.ts` currently returns a `localStorage` implementation keyed by user id.
To move to a cloud database, implement `Repository` against your backend and return it from
`createRepository(session)` once the user is signed in. Nothing in `components/` touches storage directly.

Card progress is keyed by `blockId:index`; editing a line keeps its progress, reordering cues inside a line shifts it.
