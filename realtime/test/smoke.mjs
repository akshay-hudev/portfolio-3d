// End-to-end check against a running server: two visitors use every feature
// and play a short game until both are downed.
//   SERVER_URL=http://localhost:3001 ORIGIN=http://localhost:3000 ADMIN_PASSWORD=... node test/smoke.mjs
// Writes chat messages and a game run, so point the server at a test database.
import { io } from "socket.io-client";

const URL = process.env.SERVER_URL ?? "http://localhost:3001";
const ORIGIN = process.env.ORIGIN ?? "http://localhost:3000";
const ADMIN = process.env.ADMIN_PASSWORD ?? "";
let failures = 0;

const ok = (cond, label) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) failures++;
};

function connect(auth = {}, origin = ORIGIN) {
  return io(URL, {
    transports: ["websocket"],
    extraHeaders: { origin },
    auth: { deviceType: "desktop", country: "IN", ...auth },
    reconnection: false,
    forceNew: true,
  });
}

function wait(socket, event, test = () => true, ms = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout waiting for ${event}`));
    }, ms);
    function handler(...args) {
      if (!test(...args)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(args[0]);
    }
    socket.on(event, handler);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const health = await fetch(`${URL}/healthz`).then((r) => r.json());
  ok(health.ok === true, "health endpoint answers");

  const blocked = connect({}, "https://evil.example");
  const refused = await wait(blocked, "connect_error", () => true, 5000).then(() => true, () => false);
  ok(refused, "unknown origin is refused");
  blocked.close();

  const a = connect();
  const sessionA = await wait(a, "session");
  ok(typeof sessionA.sessionId === "string" && sessionA.sessionId.length >= 24, "A gets a session token");
  const b = connect();
  const sessionB = await wait(b, "session");
  const users = await wait(a, "users-updated", (list) => list.length >= 2);
  const meA = users.find((u) => u.socketId === a.id);
  const meB = users.find((u) => u.socketId === b.id);
  ok(meA && meB, "presence lists both visitors");
  ok(meA.flag === "🇮🇳" && meA.location === "India", "country shows as flag and name");
  ok(meA.id !== sessionA.sessionId, "public id differs from the secret token");

  a.emit("cursor-change", { pos: { x: 120, y: 340 }, socketId: a.id });
  const cursor = await wait(b, "cursor-changed");
  ok(cursor.socketId === a.id && cursor.pos.x === 120, "cursor reaches the other visitor");

  a.emit("msgs-fetch-init");
  const init = await wait(a, "msgs-receive-init");
  ok(Array.isArray(init), "chat history loads");
  await wait(a, "reactions-init");

  const text = `smoke test ${Date.now()}`;
  a.emit("msg-send", { content: text });
  const msg = await wait(b, "msg-receive", (m) => m.content === text);
  ok(msg.sessionId === meA.id && /^\d+$/.test(msg.id), "message is delivered with a numeric id");

  b.emit("msg-send", { content: "a reply", replyTo: msg.id });
  const reply = await wait(a, "msg-receive", (m) => m.content === "a reply");
  ok(reply.replyTo?.id === msg.id && reply.replyTo.content === text, "reply quotes the original");

  b.emit("reaction-toggle", { messageId: msg.id, emoji: "🔥" });
  const reaction = await wait(a, "reaction-update", (r) => r.messageId === msg.id);
  ok(reaction.reactions[0]?.sessionIds.includes(meB.id), "reaction is recorded");
  b.emit("reaction-toggle", { messageId: msg.id, emoji: "🔥" });
  const removed = await wait(a, "reaction-update", (r) => r.messageId === msg.id);
  ok(removed.reactions.length === 0, "reaction toggles off");

  a.emit("msg-edit", { id: msg.id, content: `${text} (edited)` });
  const edit = await wait(b, "msg-update", (u) => u.id === msg.id);
  ok(edit.content.endsWith("(edited)") && edit.editedAt, "edit is broadcast");
  b.emit("msg-edit", { id: msg.id, content: "hijack" });
  const denied = await wait(b, "warning");
  ok(/own messages/.test(denied.message), "editing someone else's message is refused");

  a.emit("msgs-fetch-history", { before: Number(msg.id) + 10 });
  const history = await wait(a, "msgs-receive-history");
  ok(Array.isArray(history.messages) && typeof history.hasMore === "boolean", "older history pages load");

  a.emit("typing-send", { username: "ignored" });
  const typing = await wait(b, "typing-receive");
  ok(typing.socketId === a.id && typing.username === meA.name, "typing uses the server-side name");

  a.emit("confetti-send", { id: "burst-1", emoji: "🔥", x: 10, y: 20, intensity: 0.7 });
  const confetti = await wait(b, "confetti-receive");
  ok(confetti.id === "burst-1" && confetti.intensity === 0.7, "confetti is relayed");

  a.emit("keyboard:sync");
  const counts = await wait(a, "keyboard:counts");
  ok(typeof counts.react === "number", "keyboard counts sync");
  a.emit("keyboard:press", { skill: "react", sequence: 1 });
  const press = await wait(b, "keyboard:count", (c) => c.skill === "react");
  ok(press.count === counts.react + 1, "key press is counted and shared");
  a.emit("keyboard:press", { skill: "react", sequence: 1 });
  a.emit("keyboard:press", { skill: "not-a-skill", sequence: 2 });

  a.emit("update-user", { username: "Akshay", avatar: "7", color: "#60a5fa" });
  const reserved = await wait(a, "warning");
  ok(/reserved/.test(reserved.message), "reserved names are refused");
  a.emit("update-user", { username: "Smoke Tester", avatar: "7", color: "#60a5fa" });
  const renamed = await wait(b, "users-updated", (list) => list.some((u) => u.name === "Smoke Tester"));
  ok(renamed.find((u) => u.name === "Smoke Tester").avatar === "7", "profile update reaches others");

  a.emit("admin-auth", { password: "wrong" });
  const wrong = await wait(a, "warning");
  ok(/Wrong admin password|isn't set up/.test(wrong.message), "wrong admin password is refused");
  if (ADMIN) {
    a.emit("admin-auth", { password: ADMIN });
    const admin = await wait(b, "users-updated", (list) => list.some((u) => u.socketId === a.id && u.isAdmin));
    ok(!!admin, "admin badge appears after sign-in");
  }

  // Same token again: same visitor, same profile.
  const a2 = connect({ sessionId: sessionA.sessionId });
  await wait(a2, "session");
  const again = await wait(a2, "users-updated", (list) => list.some((u) => u.socketId === a2.id));
  ok(again.find((u) => u.socketId === a2.id).id === meA.id, "a returning visitor keeps their identity");
  a2.close();

  // ---- game ----
  const pong = await new Promise((resolve) => a.timeout(3000).emit("game:ping", (err) => resolve(!err)));
  ok(pong, "game ping is acknowledged");

  a.emit("game:join", { mode: "create" });
  const joinedA = await wait(a, "game:joined");
  ok(/^[a-z0-9]{4,8}$/.test(joinedA.room), "room is created");
  b.emit("game:join", { mode: "join", room: "zzzzzz" });
  const missing = await wait(b, "game:joined");
  ok(missing.error === "not-found", "unknown room is reported");
  const counted = wait(a, "game:count", (n) => n === 2);
  b.emit("game:join", { mode: "join", room: joinedA.room });
  const joinedB = await wait(b, "game:joined");
  ok(joinedB.room === joinedA.room, "second player joins the room");
  ok((await counted) === 2, "player count is broadcast");

  const lobby = await wait(a, "game:snap", (s) => s.p.length === 2);
  ok(lobby.phase === "lobby" && lobby.hostId === a.id, "lobby snapshot names the host");
  a.emit("game:start");
  await sleep(300);
  b.emit("game:ready", { ready: true });
  await wait(a, "game:snap", (s) => s.p.find((p) => p.id === b.id)?.ready);
  a.emit("game:start");
  const playing = await wait(a, "game:snap", (s) => s.phase === "playing");
  ok(!!playing.runId, "host starts the run");

  // Movement check: a 10-unit jump is cut down to what speed allows.
  const me = playing.p.find((p) => p.id === a.id);
  a.emit("game:in", [me.x + 10, me.z, 0, 0, 1, playing.runId]);
  const moved = await wait(a, "game:snap", (s) => s.p.find((p) => p.id === a.id)?.inputSeq === 1);
  const after = moved.p.find((p) => p.id === a.id);
  ok(after.x - me.x < 7.5 && after.x > me.x, `teleport is limited (moved ${(after.x - me.x).toFixed(2)} of 10)`);

  // Fight: both players aim at the nearest zombie and shoot.
  let seq = 1;
  let killed = false;
  let sawShots = false;
  let sawHits = false;
  let over = null;
  const aim = (snap, id) => {
    const p = snap.p.find((x) => x.id === id);
    if (!p) return null;
    let best = null;
    for (let i = 0; i < snap.z.length; i += 5) {
      const d = Math.hypot(snap.z[i + 2] - p.x, snap.z[i + 3] - p.z);
      if (!best || d < best.d) best = { d, a: Math.atan2(snap.z[i + 3] - p.z, snap.z[i + 2] - p.x) };
    }
    return { p, best };
  };
  const shootUntil = Date.now() + 25_000;
  const onSnap = (snap) => {
    if (snap.s.length) sawShots = true;
    if (snap.hits?.length) sawHits = true;
    if (snap.score > 0) killed = true;
    if (snap.phase === "over") over = snap;
    const firing = Date.now() < shootUntil;
    for (const [sock, id] of [[a, a.id], [b, b.id]]) {
      const t = aim(snap, id);
      if (!t) continue;
      sock.volatile.emit("game:in", [t.p.x, t.p.z, t.best?.a ?? 0, firing && t.best ? 1 : 0, ++seq, snap.runId]);
    }
  };
  let updated = false;
  a.once("game:leaderboard-updated", () => (updated = true));
  a.on("game:snap", onSnap);
  const deadline = Date.now() + 150_000;
  while (!over && Date.now() < deadline) await sleep(250);
  a.off("game:snap", onSnap);
  ok(sawShots && sawHits, "shots and hits come back in snapshots");
  ok(killed, "zombies die and score goes up");
  ok(!!over, `run ends once both players are down (wave ${over?.wave}, score ${over?.score})`);

  for (let i = 0; i < 40 && !updated; i++) await sleep(250);
  ok(updated, "saved run triggers a leaderboard refresh");
  const board = await new Promise((resolve) => a.timeout(10_000).emit("game:leaderboard", { period: "week" }, (err, r) => resolve(err ? null : r)));
  const entry = board?.data?.entries.find((e) => e.id === over?.runId);
  ok(!!entry && entry.players.some((p) => p.me), "leaderboard lists the run and marks me");
  ok(board?.data?.personalBest?.players.some((p) => p.me), "personal best is returned");

  a.emit("game:lobby");
  const back = await wait(a, "game:snap", (s) => s.phase === "lobby");
  ok(back.z.length === 0 && back.runId === null, "host returns the room to the lobby");

  // A dropped connection keeps its seat for the grace period.
  b.close();
  await wait(a, "game:snap", (s) => s.p.some((p) => !p.connected));
  const b2 = connect({ sessionId: sessionB.sessionId });
  await wait(b2, "session");
  b2.emit("game:join", { mode: "join", room: joinedA.room });
  const rejoined = await wait(b2, "game:joined");
  const seatBack = await wait(a, "game:snap", (s) => s.p.some((p) => p.id === b2.id && p.connected));
  ok(rejoined.room === joinedA.room && seatBack.p.length === 2, "reconnecting player gets their seat back");

  b2.emit("game:leave");
  a.emit("game:leave");
  await wait(a, "game:count", (n) => n === 0).then(() => ok(true, "leaving frees the seats"), () => ok(false, "leaving frees the seats"));

  b2.close();
  a.close();
  console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error("FAIL ", error.message);
  process.exit(1);
});
