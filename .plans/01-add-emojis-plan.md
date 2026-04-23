# 01 — Add emojis to craudio

## Context

You asked me to deploy Bob (RTC backend engineer) and analyze the best way to add emoji support to craudio. This document is the analysis + recommendation. **The outcome is a recommendation to make no code changes** — emojis already work through the existing UTF-8 pipeline. The plan is written so you can approve, override, or redirect to a minimal feature if you want one anyway.

## What Bob verified in the current code

The UTF-8 pipeline is already clean end-to-end:

- `server.js:38` — `JSON.parse(data.toString())` — UTF-8 decode, text preserved.
- `server.js:64-66` — `msg.text.slice(0, 2000)` stored via `better-sqlite3` into SQLite `TEXT` (UTF-8 native).
- `public/index.html:156` — `body.textContent = text` renders emoji as glyphs via the system font stack declared at `public/index.html:11` (`-apple-system, system-ui, sans-serif`), which resolves to Apple Color Emoji / Segoe UI Emoji / Noto Color Emoji on every target OS.
- `maxlength="2000"` at `public/index.html:121` matches the server cap; both sides count UTF-16 code units.

**Emoji already work.** Type one via OS input (macOS `Ctrl+Cmd+Space`, Windows `Win+.`, mobile keyboards) and it flows through the WebSocket, persists to SQLite, broadcasts to every client, and renders as a color glyph.

## Options considered

| # | Approach | Fit | Complexity | Verdict |
|---|----------|-----|------------|---------|
| 1 | **Do nothing** — rely on OS-native input | Perfect | 0 LOC | ✅ Recommended |
| 2 | Shortcode expansion (`:smile:` → 😄) | Moderate | 20–50 LOC + data (~100KB lib or curated map) | Skip |
| 3 | In-app picker button | Poor (needs bundler or 40+ LOC custom) | Meaningful | Skip |
| 4 | Twemoji rendering (SVG/image replacement) | Bad (breaks "no build, no assets") | High + CSP concerns | Skip |
| 5 | Hybrid (OS + shortcodes) | Inherits #2 cost, no unique upside | Medium | Skip |

## Recommendation: **Option 1 — do nothing**

Rationale, against the project's `CLAUDE.md` ("Minimum code that solves the problem. Nothing speculative. No abstractions for single-use code."):

- The feature already works. OS emoji pickers are what both users already know.
- Every other option adds code, dependencies, or assets to solve a problem that does not exist yet.
- For a 2-person private chat, visual cross-platform consistency (Twemoji's only real win) doesn't matter — both users know each other's OS.

### Known latent edge case (not worth fixing now)

`msg.text.slice(0, 2000)` in `server.js:64` uses UTF-16 code units and can split a surrogate pair or ZWJ sequence at the 2000-char boundary. In practice at a 2000-char cap for a 2-person chat, no one hits it; if they do, a single mangled tail codepoint is harmless. Flag for later if message-length semantics ever change.

## Files that would be modified

**None.** No edits to `server.js`, `public/index.html`, or `package.json`.

## Verification

If you accept the recommendation, verify emoji support with a quick manual test (no code changes needed):

1. `CHAT_PASSWORD=test node server.js`
2. Open `http://localhost:3000` in two browsers, sign in as "A" and "B".
3. From A, insert an emoji via OS picker (`Ctrl+Cmd+Space` on macOS) — e.g., 😄, 👍, 🎉, 👨‍👩‍👧 (ZWJ family), 🇧🇷 (flag).
4. Confirm B sees it rendered as a color glyph in real time.
5. Reload A's tab — confirm emojis render correctly in history replay.

## When to revisit

Only if a concrete need surfaces:
- **User says OS input is too slow on desktop** → add a minimal curated picker (Option 3, roll-your-own, ~40 LOC).
- **Cross-device visual drift becomes a real complaint** → consider Twemoji (Option 4). Unlikely for 2 people.

## Alternative if you want a feature anyway

If you'd rather ship something instead of "no change," Option 3 roll-your-own (a curated ~60-emoji grid below the composer, no library) is the next-best fit — ~40 LOC in `public/index.html` only, no new deps, no server changes. Say the word and I'll replan around that.
