# craudio — session handoff

**Date:** 2026-04-23
**Goal:** Private real-time messaging app between two friends.

## Requirements (from user)

1. **Platform:** web
2. **Hosting:** self-hosted
3. **Privacy:** normal (TLS + auth; no E2E encryption)
4. **Mode:** real-time (WebSockets)
5. **Content:** text only
6. **Stack:** pure HTML frontend, Node.js backend

## Architecture

Minimal 3-file app, no framework on the frontend:

- **HTTP + static:** `express` serves `public/` on port 3000
- **Realtime:** `ws` WebSocket server attached to the same HTTP server
- **Persistence:** `better-sqlite3` file `messages.db` (created on first run)
- **Auth:** shared password via `CHAT_PASSWORD` env var; clients pick their own display name
- **History:** last 100 messages sent to each client on successful auth
- **Broadcast:** every authed message is persisted then fanned out to all connected clients

### Message protocol (JSON over WebSocket)

Client → server:
- `{ type: "auth", user: "<name>", password: "<shared>" }`
- `{ type: "msg", text: "<body>" }`

Server → client:
- `{ type: "auth_ok" }` / `{ type: "auth_fail" }` (closes socket)
- `{ type: "history", messages: [{ user, text, ts }, ...] }`
- `{ type: "msg", user, text, ts }`

### Server behavior

- Unauthed sockets only accept `auth`; anything else is ignored.
- User names trimmed and capped at 32 chars; messages capped at 2000 chars.
- No rate limiting, no typing indicators, no delivery receipts — out of scope.

## Files created

```
package.json           # deps: express, ws, better-sqlite3
server.js              # HTTP + WebSocket + SQLite + broadcast
public/index.html      # login screen + chat UI (vanilla JS, dark theme)
```

`messages.db` is created at runtime (gitignore-worthy if committing).

## How to run

```bash
npm install
CHAT_PASSWORD=pickyourown node server.js
# open http://localhost:3000
```

## Verification performed

End-to-end WebSocket test with three clients confirmed:

1. Wrong password → `auth_fail` and socket closed.
2. Alice + Bob both authed → each other's messages received in real-time.
3. Carol joins later → receives full prior history on auth.

**Not tested in-browser** (no browser automation available at the time). Manual browser test recommended before deploy: two browsers, two display names, same password, exchange a few messages, reload one tab to confirm history renders.

## Deployment notes (not done in session)

- Expose via Tailscale, ngrok, or a small VPS.
- If public internet, terminate TLS at a reverse proxy (Caddy or Nginx + Let's Encrypt); the app itself speaks plain HTTP/WS.
- Set `CHAT_PASSWORD` to something non-default before exposing.

## Known limitations / explicit non-goals

- **No E2E encryption.** Server operator can read all messages (this was accepted).
- **Single shared password.** Anyone with it can impersonate any display name.
- **Single chat room.** No DMs, no channels — just two friends in one stream.
- **No reconnect/backoff on client.** A dropped WebSocket requires page reload.
- **No persistence of user identities.** Names are free-text per connection.

## Possible next steps (not requested)

- Auto-reconnect on the client.
- Per-user credentials instead of a shared password.
- TLS/reverse-proxy config file (Caddyfile or nginx.conf) as a reference.
- `.gitignore` entry for `messages.db` and `node_modules/`.
