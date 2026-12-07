# Realtime server

The realtime server behind the portfolio's live features. Naresh Khatri's original server isn't open source, so this one was written from scratch for this repository. It implements the protocol the frontend already speaks:

- **Presence:** who's online, with country flag, device and avatar, plus live cursors.
- **Chat:** messages, replies, edits (own messages, 15 minutes), emoji reactions, typing indicators, join notices and paged history.
- **Confetti** bursts from the right-click menu, shared with everyone on the page.
- **Keyboard wear:** shared press counts for every keycap on the 3D keyboard.
- **Zombie Survival:** co-op rooms for up to four players. A 20 Hz authoritative simulation runs waves, a boss every fifth wave, hitscan weapons, drops, boomer explosions, downs and revives. It saves finished runs to an all-time and weekly leaderboard.
- **Admin badge** after `/admin` in the chat, if `ADMIN_PASSWORD` is set.

Stack: Node 22, TypeScript, Socket.IO 4, PostgreSQL (`pg`). `src/protocol.ts` is an exact copy of `src/components/game/protocol.ts` in the frontend; keep the two identical.

## How it protects itself

- Only origins in `ALLOWED_ORIGINS` can connect, checked on every transport (WebSockets included).
- Every event is validated and rate limited per visitor. Chat allows 5 messages per 10 seconds; going over returns the `warning` the frontend shows.
- Each visitor holds a random session token. Other visitors only ever see a one-way hash of it, so nobody can take over someone else's messages.
- The game checks reported movement against walking and dash speed, so a modified client can't teleport. It ignores input from before the current run.
- Names like "Akshay" or "admin" are reserved for the admin. Payloads are capped at 16 KB, and each network can hold at most 12 connections.

## Running locally

```bash
npm install
npm run build
DATABASE_URL=postgres://... ALLOWED_ORIGINS=http://localhost:3000 npm start   # :3001
```

Then set `NEXT_PUBLIC_WS_URL=http://localhost:3001` for the frontend. Without `DATABASE_URL` everything still works, but chat, keyboard counts and runs aren't saved. Tables are created on start.

`npm test` runs [test/smoke.mjs](test/smoke.mjs) against a running server: two clients go through presence, chat, reactions, edits, confetti, keyboard counts, admin sign-in, reconnects and a full game. It writes messages and a run, so point the server at a test database.

## Environment

| Variable | Required | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | yes, in production | Postgres connection string (Neon free tier works). |
| `ALLOWED_ORIGINS` | yes | Comma-separated site origins, e.g. `https://akshay-portfolio-3d.vercel.app`. |
| `ADMIN_PASSWORD` | no | Enables `/admin` in the chat. |
| `RESERVED_NAMES` | no | Names only the admin may use. Default: `akshay,hmakshay,admin,moderator`. |
| `PORT` | no | Defaults to 3001; Render sets it. |

## Deploying (Render, free)

Web service, root directory `realtime`. Build `npm ci --include=dev && npm run build`, start `node dist/index.js`, health check `/healthz`. Free instances sleep after 15 minutes without traffic and take about a minute to wake. The frontend keeps retrying, so live features come back on their own.
