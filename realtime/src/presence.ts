// Visitors: sessions, presence list, live cursors, chat, reactions, typing,
// confetti bursts and admin sign-in.
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Server, Socket } from "socket.io";
import { ADMIN_PASSWORD, RESERVED_NAMES } from "./config.js";
import { query } from "./db.js";
import { Limiter } from "./limits.js";

export type DeviceType = "mobile" | "tablet" | "desktop";

export type Session = {
  id: string; // public id, shown to other visitors
  tokenHash: string; // the visitor keeps the token, we keep its hash
  name: string;
  avatar: string;
  color: string;
  isAdmin: boolean;
  createdAt: string;
  lastJoinAt: number | null;
  persisted: boolean;
};

export type Visitor = {
  session: Session;
  token: string;
  location: string;
  flag: string;
  country: string;
  deviceType: DeviceType;
};

type Reaction = { emoji: string; sessionIds: string[]; names: string[] };

type MessageRow = {
  id: string;
  kind: string;
  session_id: string;
  username: string;
  avatar: string;
  color: string | null;
  flag: string;
  country: string;
  content: string;
  reply_to: string | null;
  created_at: Date;
  edited_at: Date | null;
  reply_username?: string | null;
  reply_content?: string | null;
};

// Same palette as the profile editor in the frontend.
export const COLORS = [
  "#60a5fa", "#f87171", "#4ade80", "#facc15", "#c084fc",
  "#fb923c", "#f43f5e", "#818cf8", "#22d3ee", "#a3e635",
];
const REACTIONS = new Set(["👍", "❤️", "😂", "😮", "🔥"]);
const CONFETTI = new Set(["❤️", "😂", "😮", "😢", "😡", "🔥"]);
const ADJECTIVES = [
  "Swift", "Quiet", "Brave", "Clever", "Sunny", "Lucky", "Curious", "Mellow", "Witty", "Bold",
  "Cosmic", "Fuzzy", "Gentle", "Jolly", "Nimble", "Rapid", "Sleepy", "Spicy", "Stellar", "Zesty",
];
const ANIMALS = [
  "Otter", "Falcon", "Panda", "Fox", "Koala", "Lynx", "Owl", "Tiger", "Dolphin", "Raven",
  "Gecko", "Bison", "Heron", "Moose", "Puffin", "Shark", "Wombat", "Yak", "Badger", "Comet",
];

const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;
const AVATAR_RE = /^(100|[1-9][0-9]?)$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const MAX_MESSAGE = 500;
const MAX_NAME = 24;
const PAGE = 50;
const EDIT_WINDOW = "15 minutes";
const JOIN_QUIET_MS = 30 * 60_000;
const MAX_LISTED_USERS = 200;

const regions = new Intl.DisplayNames(["en"], { type: "region" });

// Sessions with at least one open socket, by token hash and by public id.
const live = new Map<string, { session: Session; sockets: number }>();
const liveById = new Map<string, Session>();
const visitors = new Map<string, { socketId: string; visitor: Visitor }>();

const limits = {
  cursor: new Limiter(20, 12),
  chat: new Limiter(5, 0.5),
  edit: new Limiter(5, 0.5),
  reaction: new Limiter(10, 2),
  typing: new Limiter(3, 1),
  confetti: new Limiter(5, 2),
  profile: new Limiter(4, 0.1),
  admin: new Limiter(3, 1 / 60),
  history: new Limiter(6, 1),
};

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const hashToken = (token: string) => sha256(`token:${token}`).toString("base64url");
const publicId = (token: string) => sha256(`id:${token}`).toString("base64url").slice(0, 16);

export const visitorOf = (socket: Socket) => socket.data.visitor as Visitor;
export const profileOf = (sessionId: string) => liveById.get(sessionId);

function clean(value: unknown, max: number, singleLine = false) {
  if (typeof value !== "string") return "";
  // Strip control and invisible formatting characters (keeps the emoji joiner).
  let text = value
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​‌‎‏‪-‮⁠-⁤﻿]/g, "");
  text = singleLine ? text.replace(/\s+/g, " ") : text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n");
  return Array.from(text.trim()).slice(0, max).join("").trim();
}

const toId = (value: unknown) => {
  const id = typeof value === "string" && /^\d{1,15}$/.test(value) ? Number(value) : value;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
};

const reserved = (name: string) => {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return RESERVED_NAMES.some((item) => item.toLowerCase().replace(/[^a-z0-9]/g, "") === key);
};

function countryOf(socket: Socket) {
  const auth = socket.handshake.auth ?? {};
  const headers = socket.handshake.headers;
  const candidates = [auth.country, headers["cf-ipcountry"], headers["x-vercel-ip-country"]];
  for (const value of candidates) {
    const code = typeof value === "string" ? value.trim().toUpperCase() : "";
    if (/^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1") return code;
  }
  return "";
}

function flagOf(code: string) {
  if (!code) return "??";
  return String.fromCodePoint(...Array.from(code, (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

function regionName(code: string) {
  if (!code) return "Unknown";
  try {
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

function newProfile() {
  return {
    name: `${ADJECTIVES[randomInt(ADJECTIVES.length)]} ${ANIMALS[randomInt(ANIMALS.length)]}`,
    avatar: String(randomInt(1, 101)),
    color: COLORS[randomInt(COLORS.length)],
  };
}

async function loadSession(token: string): Promise<Session> {
  const tokenHash = hashToken(token);
  const open = live.get(tokenHash);
  if (open) return open.session;
  const id = publicId(token);
  try {
    const { rows } = await query<{
      name: string; avatar: string; color: string; is_admin: boolean; created_at: Date; last_join_at: Date | null;
    }>(
      "update sessions set last_seen = now() where token_hash = $1 returning name, avatar, color, is_admin, created_at, last_join_at",
      [tokenHash],
    );
    const row = rows[0];
    if (row) {
      return {
        id, tokenHash, name: row.name, avatar: row.avatar, color: row.color, isAdmin: row.is_admin,
        createdAt: row.created_at.toISOString(), lastJoinAt: row.last_join_at?.getTime() ?? null, persisted: true,
      };
    }
    const profile = newProfile();
    const created = await query<{ created_at: Date }>(
      `insert into sessions (id, token_hash, name, avatar, color) values ($1, $2, $3, $4, $5)
       on conflict (token_hash) do update set last_seen = now() returning created_at`,
      [id, tokenHash, profile.name, profile.avatar, profile.color],
    );
    return { id, tokenHash, ...profile, isAdmin: false, createdAt: created.rows[0].created_at.toISOString(), lastJoinAt: null, persisted: true };
  } catch (error) {
    // Database down: keep the visitor's token so their identity comes back later.
    console.error("[presence] session lookup failed:", (error as Error).message);
    return { id, tokenHash, ...newProfile(), isAdmin: false, createdAt: new Date().toISOString(), lastJoinAt: null, persisted: false };
  }
}

// Socket middleware: resolves the visitor before any event handler runs.
export async function authenticate(socket: Socket) {
  const auth = socket.handshake.auth ?? {};
  const given = typeof auth.sessionId === "string" && TOKEN_RE.test(auth.sessionId) ? auth.sessionId : null;
  const token = given ?? randomBytes(24).toString("base64url");
  const session = await loadSession(token);
  const country = countryOf(socket);
  const deviceType: DeviceType = ["mobile", "tablet", "desktop"].includes(auth.deviceType) ? auth.deviceType : "desktop";
  const visitor: Visitor = { session, token, country, location: regionName(country), flag: flagOf(country), deviceType };
  socket.data.visitor = visitor;
}

function userList() {
  const now = new Date().toISOString();
  return [...visitors.values()].slice(0, MAX_LISTED_USERS).map(({ socketId, visitor: { session, location, flag, deviceType } }) => ({
    id: session.id,
    socketId,
    name: session.name,
    avatar: session.avatar,
    color: session.color,
    isOnline: true,
    location,
    flag,
    deviceType,
    lastSeen: now,
    createdAt: session.createdAt,
    ...(session.isAdmin && { isAdmin: true }),
  }));
}

let usersTimer: NodeJS.Timeout | null = null;
function scheduleUsers(io: Server) {
  if (usersTimer) return;
  usersTimer = setTimeout(() => {
    usersTimer = null;
    io.emit("users-updated", userList());
  }, 150);
}

export const onlineCount = () => visitors.size;

function toItem(row: MessageRow) {
  const createdAt = row.created_at.toISOString();
  if (row.kind !== "user") {
    return { id: String(row.id), type: "system", subtype: "join", sessionId: row.session_id, username: row.username, flag: row.flag, createdAt };
  }
  return {
    id: String(row.id),
    sessionId: row.session_id,
    flag: row.flag,
    country: row.country,
    username: row.username,
    avatar: row.avatar,
    ...(row.color && { color: row.color }),
    content: row.content,
    createdAt,
    ...(row.edited_at && { editedAt: row.edited_at.toISOString() }),
    ...(row.reply_to && row.reply_username != null && {
      replyTo: { id: String(row.reply_to), username: row.reply_username, content: row.reply_content ?? "" },
    }),
  };
}

const SELECT_MESSAGES = `select m.*, r.username as reply_username, r.content as reply_content
  from messages m left join messages r on r.id = m.reply_to and r.kind = 'user'`;

async function reactionsFor(ids: (string | number)[]) {
  const out: Record<string, Reaction[]> = {};
  if (!ids.length) return out;
  const { rows } = await query<{ message_id: string; emoji: string; session_id: string; name: string }>(
    "select message_id, emoji, session_id, name from reactions where message_id = any($1::bigint[]) order by created_at",
    [ids.map(String)],
  );
  for (const row of rows) {
    const list = (out[row.message_id] ??= []);
    let reaction = list.find((item) => item.emoji === row.emoji);
    if (!reaction) list.push((reaction = { emoji: row.emoji, sessionIds: [], names: [] }));
    reaction.sessionIds.push(row.session_id);
    reaction.names.push(row.name);
  }
  return out;
}

// The newest PAGE chat messages before `before`, plus join notices in the same range.
async function page(before: number | null) {
  const params: unknown[] = before ? [before] : [];
  const { rows: messages } = await query<MessageRow>(
    `${SELECT_MESSAGES} where m.kind = 'user' ${before ? "and m.id < $1" : ""} order by m.id desc limit ${PAGE + 1}`,
    params,
  );
  const hasMore = messages.length > PAGE;
  const kept = messages.slice(0, PAGE);
  const low = hasMore ? kept[kept.length - 1].id : "0";
  const { rows: notices } = await query<MessageRow>(
    `select * from messages where kind <> 'user' and id >= $1 ${before ? "and id < $2" : ""} order by id desc limit 100`,
    before ? [low, before] : [low],
  );
  const items = [...kept, ...notices].sort((a, b) => Number(a.id) - Number(b.id)).map(toItem);
  return { items, hasMore, reactions: await reactionsFor(kept.map((row) => row.id)) };
}

async function announceJoin(io: Server, visitor: Visitor) {
  const { session } = visitor;
  if (!session.persisted || (session.lastJoinAt && Date.now() - session.lastJoinAt < JOIN_QUIET_MS)) return;
  session.lastJoinAt = Date.now();
  try {
    const { rows } = await query<MessageRow>(
      `insert into messages (kind, session_id, username, avatar, color, flag, country)
       values ('join', $1, $2, $3, $4, $5, $6) returning *`,
      [session.id, session.name, session.avatar, session.color, visitor.flag, visitor.country],
    );
    await query("update sessions set last_join_at = now() where id = $1", [session.id]);
    io.emit("msg-receive", toItem(rows[0]));
  } catch (error) {
    console.error("[presence] join notice failed:", (error as Error).message);
  }
}

function safeEqual(a: string, b: string) {
  return timingSafeEqual(sha256(`admin:${a}`), sha256(`admin:${b}`));
}

export function attachPresence(io: Server, socket: Socket) {
  const visitor = visitorOf(socket);
  const entry = live.get(visitor.session.tokenHash);
  if (entry) entry.sockets++;
  else live.set(visitor.session.tokenHash, { session: visitor.session, sockets: 1 });
  // Tabs of one visitor share a session object, so profile edits reach all of them.
  visitor.session = live.get(visitor.session.tokenHash)!.session;
  const session = visitor.session;
  liveById.set(session.id, session);
  visitors.set(socket.id, { socketId: socket.id, visitor });

  const warn = (message: string) => socket.emit("warning", { message });

  socket.emit("session", { sessionId: visitor.token });
  scheduleUsers(io);
  void announceJoin(io, visitor);

  socket.on("cursor-change", (data: unknown) => {
    const pos = (data as { pos?: { x?: unknown; y?: unknown } } | null)?.pos;
    const x = pos?.x;
    const y = pos?.y;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (Math.abs(x) > 1e6 || Math.abs(y) > 1e7 || !limits.cursor.take(socket.id)) return;
    socket.broadcast.volatile.emit("cursor-changed", { pos: { x: Math.round(x), y: Math.round(y) }, socketId: socket.id });
  });

  socket.on("update-user", async (data: unknown) => {
    const input = (data ?? {}) as { username?: unknown; avatar?: unknown; color?: unknown };
    if (!limits.profile.take(session.id)) return warn("You're changing your profile too often. Try again in a minute.");
    const name = clean(input.username, MAX_NAME, true);
    const avatar = typeof input.avatar === "string" ? input.avatar : String(input.avatar ?? "");
    const color = typeof input.color === "string" ? input.color : session.color;
    if (name.length < 2) return warn("Names need at least 2 characters.");
    if (!AVATAR_RE.test(avatar) || !COLOR_RE.test(color)) return warn("That profile picture or colour isn't available.");
    if (!session.isAdmin && reserved(name)) return warn(`"${name}" is reserved. Pick another name.`);
    session.name = name;
    session.avatar = avatar;
    session.color = color.toLowerCase();
    scheduleUsers(io);
    if (!session.persisted) return;
    try {
      await query("update sessions set name = $1, avatar = $2, color = $3 where id = $4", [session.name, avatar, session.color, session.id]);
    } catch (error) {
      console.error("[presence] profile save failed:", (error as Error).message);
    }
  });

  socket.on("admin-auth", async (data: unknown) => {
    if (!limits.admin.take(session.id)) return warn("Too many admin sign-in attempts. Try again in a few minutes.");
    if (!ADMIN_PASSWORD) return warn("Admin sign-in isn't set up on this server.");
    const password = (data as { password?: unknown } | null)?.password;
    if (typeof password !== "string" || !safeEqual(password, ADMIN_PASSWORD)) return warn("Wrong admin password.");
    session.isAdmin = true;
    scheduleUsers(io);
    if (session.persisted) await query("update sessions set is_admin = true where id = $1", [session.id]).catch(() => undefined);
  });

  socket.on("msgs-fetch-init", async () => {
    if (!limits.history.take(socket.id)) return;
    try {
      const { items, reactions } = await page(null);
      socket.emit("msgs-receive-init", items);
      socket.emit("reactions-init", reactions);
    } catch (error) {
      console.error("[chat] init failed:", (error as Error).message);
      socket.emit("msgs-receive-init", []);
      socket.emit("reactions-init", {});
      warn("Chat history is unavailable right now.");
    }
  });

  socket.on("msgs-fetch-history", async (data: unknown) => {
    const before = toId((data as { before?: unknown } | null)?.before);
    if (!before || !limits.history.take(socket.id)) return;
    try {
      const { items, hasMore, reactions } = await page(before);
      socket.emit("msgs-receive-history", { messages: items, hasMore, reactions });
    } catch (error) {
      console.error("[chat] history failed:", (error as Error).message);
      socket.emit("msgs-receive-history", { messages: [], hasMore: false, reactions: {} });
    }
  });

  socket.on("msg-send", async (data: unknown) => {
    const input = (data ?? {}) as { content?: unknown; replyTo?: unknown };
    if (!limits.chat.take(session.id)) {
      return warn("You're sending messages too fast (msg-send limit: 5 per 10 seconds). Wait a moment.");
    }
    const content = clean(input.content, MAX_MESSAGE);
    if (!content) return;
    const replyTo = toId(input.replyTo);
    try {
      const { rows } = await query<MessageRow>(
        `with inserted as (
           insert into messages (kind, session_id, username, avatar, color, flag, country, content, reply_to)
           values ('user', $1, $2, $3, $4, $5, $6, $7,
             (select id from messages where id = $8 and kind = 'user'))
           returning *)
         select i.*, r.username as reply_username, r.content as reply_content
         from inserted i left join messages r on r.id = i.reply_to`,
        [session.id, session.name, session.avatar, session.color, visitor.flag, visitor.country, content, replyTo],
      );
      io.emit("msg-receive", toItem(rows[0]));
      socket.broadcast.emit("typing-receive", { socketId: socket.id, username: session.name, isTyping: false });
    } catch (error) {
      console.error("[chat] send failed:", (error as Error).message);
      warn("Your message couldn't be saved (msg-send failed). Try again.");
    }
  });

  socket.on("msg-edit", async (data: unknown) => {
    const input = (data ?? {}) as { id?: unknown; content?: unknown };
    const id = toId(input.id);
    const content = clean(input.content, MAX_MESSAGE);
    if (!id || !content || !limits.edit.take(session.id)) return;
    try {
      const { rows } = await query<{ edited_at: Date }>(
        `update messages set content = $1, edited_at = now()
         where id = $2 and kind = 'user' and session_id = $3 and created_at > now() - interval '${EDIT_WINDOW}'
         returning edited_at`,
        [content, id, session.id],
      );
      if (!rows.length) return warn("You can only edit your own messages from the last 15 minutes.");
      io.emit("msg-update", { id: String(id), content, editedAt: rows[0].edited_at.toISOString() });
    } catch (error) {
      console.error("[chat] edit failed:", (error as Error).message);
      warn("That edit couldn't be saved. Try again.");
    }
  });

  socket.on("reaction-toggle", async (data: unknown) => {
    const input = (data ?? {}) as { messageId?: unknown; emoji?: unknown };
    const id = toId(input.messageId);
    const emoji = input.emoji;
    if (!id || typeof emoji !== "string" || !REACTIONS.has(emoji) || !limits.reaction.take(session.id)) return;
    try {
      const removed = await query("delete from reactions where message_id = $1 and emoji = $2 and session_id = $3", [id, emoji, session.id]);
      if (!removed.rowCount) {
        await query(
          `insert into reactions (message_id, emoji, session_id, name)
           select $1, $2, $3, $4 where exists (select 1 from messages where id = $1 and kind = 'user')
           on conflict do nothing`,
          [id, emoji, session.id, session.name],
        );
      }
      const reactions = (await reactionsFor([id]))[String(id)] ?? [];
      io.emit("reaction-update", { messageId: String(id), reactions });
    } catch (error) {
      console.error("[chat] reaction failed:", (error as Error).message);
    }
  });

  socket.on("typing-send", () => {
    if (!limits.typing.take(socket.id)) return;
    socket.broadcast.emit("typing-receive", { socketId: socket.id, username: session.name, isTyping: true });
  });

  socket.on("confetti-send", (data: unknown) => {
    const input = (data ?? {}) as { id?: unknown; emoji?: unknown; x?: unknown; y?: unknown; intensity?: unknown };
    const { id, emoji, x, y } = input;
    if (typeof id !== "string" || id.length > 120 || typeof emoji !== "string" || !CONFETTI.has(emoji)) return;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (Math.abs(x) > 1e6 || Math.abs(y) > 1e7 || !limits.confetti.take(socket.id)) return;
    const intensity = typeof input.intensity === "number" && Number.isFinite(input.intensity)
      ? Math.min(1, Math.max(0, input.intensity))
      : 0.5;
    socket.broadcast.emit("confetti-receive", { id, emoji, x: Math.round(x), y: Math.round(y), intensity });
  });

  socket.on("disconnect", () => {
    visitors.delete(socket.id);
    for (const limiter of [limits.cursor, limits.typing, limits.confetti, limits.history]) limiter.drop(socket.id);
    const open = live.get(session.tokenHash);
    if (open && --open.sockets <= 0) {
      live.delete(session.tokenHash);
      liveById.delete(session.id);
      if (session.persisted) void query("update sessions set last_seen = now() where id = $1", [session.id]).catch(() => undefined);
    }
    scheduleUsers(io);
  });
}

// Join notices are only useful for a while; keep the table small.
export async function pruneNotices() {
  try {
    await query("delete from messages where kind <> 'user' and created_at < now() - interval '30 days'");
  } catch (error) {
    console.error("[chat] prune failed:", (error as Error).message);
  }
}
