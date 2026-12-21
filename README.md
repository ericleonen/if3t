# Q

Cues for mathematics.

```
npm install
npm run dev
```

## Writing

- `#`, `##`, `###` for sections. Every other line is a cue.
- A cue must be an **iff** (`<=>` `<>` `==` `<->`) or a **then** (`=>` `>>` `->`), never both. Enter won’t create a new line until it is one.
- `$…$` is rendered with KaTeX in display style.
- Pasting several lines splits them into separate cues.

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
