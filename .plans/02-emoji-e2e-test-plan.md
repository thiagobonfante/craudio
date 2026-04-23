# 02 — Emoji E2E Test Plan

## Goal

Empirically verify the claim in `.plans/01-add-emojis-plan.md` that emojis already work end-to-end through craudio's existing UTF-8 pipeline with **zero code changes**. Tests either confirm the "do nothing" recommendation or disprove it by exposing a real defect.

## Scope

- In-scope: emoji authoring, WebSocket broadcast, SQLite persistence, history replay, rendering via system font stack. Single-message lifecycle across two clients.
- Out-of-scope: authentication security, rate limiting, reconnection, concurrency at scale, accessibility, mobile browsers. The app is a 2-person private chat — we match that threat/usage model.

## Environment

- Platform: macOS (Darwin 25.4.0)
- Node: v20.19.0
- Server: `CHAT_PASSWORD=test node server.js` on `http://localhost:3000`
- Browser driver: `playwright-cli` (Chromium default)
- Two browser sessions to simulate users A and B:
  - Session `a`: user "Alice"
  - Session `b`: user "Bob"
- Shared password: `test`
- DB: `messages.db` at repo root (SQLite `TEXT`). We do **not** reset the DB between tests — history accumulates, and replay tests rely on that.

## Approach

Text input avoids OS emoji picker chords (unreliable in automation). Instead we set the composer `<input>` value directly via `eval` to the exact codepoint, dispatch a real submit event, then assert the rendered `textContent` on both clients. This isolates the pipeline (WebSocket → SQLite → broadcast → render) from OS IME behavior, which is not what the plan's recommendation hinges on.

For each case we capture on the **receiver** (B):
1. The rendered `textContent` of the latest message body.
2. Its codepoint sequence (`[...text].map(c => c.codePointAt(0).toString(16))`) — this is the load-bearing assertion. Two glyphs can look identical but differ in sequence (e.g., ZWJ family vs. three separate people). Codepoints don't lie.

Then we reload A and re-read the most recent messages to verify history persistence.

## Test Matrix

| ID    | Title                               | Input (code units / desc)                              | Expected on sender + receiver                                          | Expected in history reload |
| ----- | ----------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------- | -------------------------- |
| T-01  | BMP emoji                           | `😄` (U+1F604 — wait, non-BMP actually; see T-02)       | Identical codepoints                                                   | Identical                  |
| T-02  | Surrogate-pair emoji (party)        | `🎉` (U+1F389, surrogate pair D83C DF89)                | Identical codepoints                                                   | Identical                  |
| T-03  | Surrogate-pair emoji (thumbs up)    | `👍` (U+1F44D)                                          | Identical codepoints                                                   | Identical                  |
| T-04  | ZWJ sequence — family               | `👨‍👩‍👧` (U+1F468 U+200D U+1F469 U+200D U+1F467)        | Full 5-codepoint sequence preserved, renders as single glyph           | Identical                  |
| T-05  | Regional indicator flag             | `🇧🇷` (U+1F1E7 U+1F1F7)                                | Both regional indicators preserved, renders as Brazil flag             | Identical                  |
| T-06  | Skin-tone modifier                  | `👍🏽` (U+1F44D U+1F3FD)                                | Both codepoints preserved, renders as one medium-skin thumbs-up        | Identical                  |
| T-07  | Mixed text + emoji                  | `Hello 👋 world 🌍!`                                    | Exact text + codepoints preserved, whitespace intact                   | Identical                  |
| T-08  | Real-time broadcast A → B           | Send any emoji from A; B receives without reload       | Message appears on B's DOM within 2s, identical codepoints             | n/a                        |
| T-09  | History replay on reload            | Reload A after T-01..T-07; confirm all render          | All prior emoji messages present in DOM in order, identical codepoints | pass                       |
| T-10  | Boundary: surrogate split at cap    | 1999 ASCII chars + `🎉` → server slices at 2000 UTF-16 code units, splitting the pair | Document actual behavior — server either stores lone high surrogate (mojibake tail) or handles gracefully | Document actual            |

Priority: T-01..T-08 are P0 for the plan's claim. T-09 is P0 for the "persists to SQLite" claim. T-10 is P1 — the plan explicitly calls it a latent edge case and says a single mangled tail codepoint is harmless; this test's job is to record observed behavior, not to fail the plan.

## Risk & Edge-Case Coverage

Non-obvious risks we do cover:
- **Surrogate pair splitting in JSON.parse / WebSocket frame**: T-02, T-03 probe the decode path in `server.js:38`.
- **ZWJ breakage**: T-04 checks that the joiner (U+200D) survives `slice(0, 2000)` and is rendered by the browser as a single cluster.
- **Regional indicator pairing**: T-05 ensures the two codepoints render as a single flag, not two letters.
- **Skin-tone modifier attachment**: T-06 checks the modifier stays adjacent to its base.
- **XSS via emoji-adjacent input**: rendering is via `textContent` (public/index.html:156) so HTML is safe by construction; we do not separately probe this — it's a code review observation, not a runtime test.
- **Surrogate split at the `slice(0, 2000)` boundary** (T-10): the plan's documented latent bug. We measure, we don't fix.

Risks we do NOT cover (out of scope for this plan):
- Multi-device font rendering parity (plan explicitly calls out that cross-device visual drift isn't a concern for 2 users who know each other's OS).
- Old skin-tone modifiers on legacy emoji without variation selectors.
- Emoji-13+/15 sequences added after 2023.

## Exit Criteria

- **Plan's recommendation confirmed** if T-01..T-09 all PASS. T-10 is informational — a documented, graceful failure is acceptable per the plan.
- **Plan's recommendation disproven** if any of T-01..T-09 fail, or if T-10 produces data loss beyond the tail codepoint (e.g., the whole message is dropped, or the surrogate-split payload crashes the server).

## Re-run Instructions (for a human)

1. `CHAT_PASSWORD=test node server.js` from repo root.
2. Open two browser windows in private mode at `http://localhost:3000`.
3. Sign in as "Alice" and "Bob" with password `test`.
4. From Alice: paste each emoji in the matrix, send, verify it renders on both windows.
5. Reload Alice's tab; verify history replay shows all prior emojis with correct glyphs.
6. For T-10: use browser devtools console: `textInput.value = 'a'.repeat(1999) + '🎉'; composer.dispatchEvent(new Event('submit', {cancelable: true}))`. Observe the rendered message — expect either `🎉` intact (if slice is codepoint-aware) or a replacement glyph / trailing `\uD83C` (if split at code unit).

---

## Results

_(populated during execution)_
