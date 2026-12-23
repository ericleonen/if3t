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

## Accounts & storage

Without an account, everything stays in this browser (`localStorage`).
With `DATABASE_URL` set, people can sign up (email + password, optionally Google/GitHub) and their pages,
practice history and settings live in Postgres (Neon). The first sign-in moves pages written as a guest into the account.

- Auth: [Better Auth](https://better-auth.com), mounted at `/api/auth/*` (`lib/server/auth.ts`).
- Data: `/api/data` (`app/api/data/route.ts`), every query scoped to the signed-in user. Last edit wins per page.
- Client: `lib/repo/cloud.ts` keeps a local copy for instant loads and offline use, and an outbox that retries until the server has every change.
- Schema: `lib/server/schema.ts` (Drizzle). After changing it run `npm run db:generate` and commit the new file in `drizzle/`. Migrations apply automatically on Vercel builds (`vercel-build`), or with `npm run db:migrate`.

Environment variables are listed in `.env.example`.

### Local development with a database

```bash
cp .env.example .env.local   # fill in DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL=http://localhost:3000
npm run db:migrate
npm run dev
```

Without `RESEND_API_KEY`, password-reset links are printed to the dev server's log.

Card progress is keyed by `blockId:index`; editing a line keeps its progress, reordering cues inside a line shifts it.
