// Zombie Survival: co-op rooms of up to four players with an authoritative
// 20 Hz simulation. Clients predict their own movement and send positions;
// the server checks speed, runs the zombies, hitscan, drops and waves, and
// saves finished runs to the leaderboard.
import { randomInt, randomUUID } from "node:crypto";
import type { Server, Socket } from "socket.io";
import { query } from "./db.js";
import { Limiter } from "./limits.js";
import { profileOf, visitorOf } from "./presence.js";
import {
  ARENA,
  BOOM_RADIUS,
  DASH_CD,
  DASH_SPEED,
  DASH_TIME,
  DROP_TTL,
  D_HEALTH,
  D_NUKE,
  D_SHOTGUN,
  D_SMG,
  E_BOOM,
  E_NUKE,
  E_PICKUP,
  E_REVIVE,
  MAX_PLAYERS,
  PLAYER_HP,
  PLAYER_R,
  PLAYER_SPEED,
  RECONNECT_GRACE_MS,
  REVIVE_RANGE,
  REVIVE_TIME,
  ROOM_RE,
  TICK_HZ,
  WEAPONS,
  ZOMBIES,
  Z_BOOMER,
  Z_BOSS,
  Z_BRUTE,
  Z_RUNNER,
  Z_WALKER,
  castRay,
  collide,
  type GameJoinError,
  type GameJoined,
  type GamePhase,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  type LeaderboardReply,
  type PlayerSnap,
  type Snapshot,
} from "./protocol.js";

const DT = 1 / TICK_HZ;
const MAX_ROOMS = 60;
const CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
const FIRST_WAVE_DELAY = 3;
const WAVE_BREAK = 6;
// Movement check: normal speed with some slack for network jitter, plus a dash.
const MOVE_SLACK = 1.35;
const MOVE_CAP = PLAYER_SPEED * 0.35;
const DASH_DIST = DASH_SPEED * DASH_TIME * 1.15;
const DASH_REFILL = DASH_DIST / (DASH_CD * 0.85);
const PICKUP_R = 1.2;
const MAX_DROPS = 6;
const REVIVE_HP = 40;
const WAVE_CLEAR_HP = 30;
const BOOM_PLAYER_DMG = 32;
const BOOM_ZOMBIE_DMG = 70;

type Player = {
  socketId: string;
  sessionId: string;
  name: string;
  color: string;
  avatar: string;
  x: number;
  z: number;
  a: number;
  hp: number;
  w: number;
  ammo: number;
  down: boolean;
  rev: number;
  kills: number;
  inputSeq?: number;
  ready: boolean;
  connected: boolean;
  firing: boolean;
  fireCd: number;
  budget: number;
  dashBudget: number;
  lastInput: number;
  grace: NodeJS.Timeout | null;
};

type Zombie = {
  id: number;
  type: number;
  x: number;
  z: number;
  r: number;
  hp: number;
  max: number;
  speed: number;
  dmg: number;
  atk: number;
  side: number;
  stuck: number;
};

type Drop = { id: number; type: number; x: number; z: number; ttl: number };
type Hit = { x: number; z: number; type: number; damage: number };
type Boom = { x: number; z: number; by: Player | null };

type Room = {
  code: string;
  hostId: string | null;
  runId: string | null;
  phase: GamePhase;
  wave: number;
  next: number;
  queue: number[];
  spawnT: number;
  score: number;
  best: number;
  players: Player[];
  zombies: Map<number, Zombie>;
  drops: Map<number, Drop>;
  shots: number[];
  events: number[];
  hits: Map<number, Hit>;
  booms: Boom[];
  ids: number;
  startedAt: number;
  tick: number;
  dirty: boolean;
};

type RunRow = {
  id: string;
  wave: number;
  score: number;
  duration: number;
  ended_at: Date;
  players: { sessionId: string; name: string; color: string; avatar?: string; kills: number }[];
};

const rooms = new Map<string, Room>();
const seats = new Map<string, { room: Room; player: Player }>();
const joins = new Limiter(6, 1);
const boards = new Limiter(6, 1);
const boardCache = new Map<LeaderboardPeriod, { at: number; rows: RunRow[] }>();
let io: Server;
let serverBest = 0;
let lastCount = -1;

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const channel = (room: Room) => `game:${room.code}`;
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const isOpen = (socketId: string) => io.sockets.sockets.get(socketId)?.connected === true;
const active = (p: Player) => p.connected && !p.down;

function seatedCount() {
  let n = 0;
  for (const room of rooms.values()) for (const p of room.players) if (p.connected) n++;
  return n;
}

function broadcastCount() {
  const n = seatedCount();
  if (n === lastCount) return;
  lastCount = n;
  io.emit("game:count", n);
}

function newCode() {
  for (;;) {
    let code = "";
    for (let i = 0; i < 6; i++) code += CODE_CHARS[randomInt(CODE_CHARS.length)];
    if (!rooms.has(code)) return code;
  }
}

function spawnSpot(p: Player, index: number) {
  const angle = index * (Math.PI / 2) + Math.PI / 4;
  p.x = Math.cos(angle) * 2.5;
  p.z = Math.sin(angle) * 2.5;
  p.a = angle + Math.PI;
  collide(p, PLAYER_R);
}

function resetPlayer(p: Player, index: number) {
  p.hp = PLAYER_HP;
  p.w = 0;
  p.ammo = Infinity;
  p.down = false;
  p.rev = 0;
  p.kills = 0;
  p.firing = false;
  p.fireCd = 0;
  p.budget = MOVE_CAP;
  p.dashBudget = DASH_DIST;
  p.inputSeq = undefined;
  spawnSpot(p, index);
}

function newPlayer(socket: Socket): Player {
  const { session } = visitorOf(socket);
  return {
    socketId: socket.id,
    sessionId: session.id,
    name: session.name,
    color: session.color,
    avatar: session.avatar,
    x: 0, z: 0, a: 0,
    hp: PLAYER_HP, w: 0, ammo: Infinity,
    down: false, rev: 0, kills: 0,
    ready: false, connected: true, firing: false, fireCd: 0,
    budget: MOVE_CAP, dashBudget: DASH_DIST, lastInput: performance.now(),
    grace: null,
  };
}

function pickHost(room: Room) {
  return (room.players.find((p) => p.connected) ?? room.players[0])?.socketId ?? null;
}

// ---- snapshots ------------------------------------------------------------

function snapshot(room: Room): Snapshot {
  const z: number[] = [];
  for (const zed of room.zombies.values()) z.push(zed.id, zed.type, r2(zed.x), r2(zed.z), r2(Math.max(0, zed.hp) / zed.max));
  const d: number[] = [];
  const dropTtl: Record<number, number> = {};
  for (const drop of room.drops.values()) {
    d.push(drop.id, drop.type, r2(drop.x), r2(drop.z));
    dropTtl[drop.id] = r1(drop.ttl);
  }
  return {
    room: room.code,
    hostId: room.hostId,
    runId: room.runId,
    phase: room.phase,
    wave: room.wave,
    left: room.queue.length + room.zombies.size,
    next: r1(room.next),
    score: room.score,
    best: Math.max(serverBest, room.best),
    p: room.players.map((p): PlayerSnap => {
      const profile = profileOf(p.sessionId);
      if (profile) {
        p.name = profile.name;
        p.color = profile.color;
        p.avatar = profile.avatar;
      }
      return {
        id: p.socketId,
        name: p.name,
        color: p.color,
        x: r2(p.x),
        z: r2(p.z),
        a: r2(p.a),
        hp: Math.max(0, Math.round(p.hp)),
        w: p.w,
        ammo: Number.isFinite(p.ammo) ? p.ammo : -1,
        down: p.down,
        rev: r2(p.rev),
        kills: p.kills,
        ...(p.inputSeq !== undefined && { inputSeq: p.inputSeq }),
        ready: p.ready,
        connected: p.connected,
      };
    }),
    z,
    d,
    s: room.shots,
    e: room.events,
    ...(room.hits.size > 0 && { hits: [...room.hits.values()].map((h) => ({ ...h, damage: Math.round(h.damage) })) }),
    ...(room.drops.size > 0 && { dropTtl }),
  };
}

function sendSnap(room: Room) {
  const target = room.phase === "playing" ? io.to(channel(room)).volatile : io.to(channel(room));
  target.emit("game:snap", snapshot(room));
}

// ---- seats ----------------------------------------------------------------

function seat(socket: Socket, room: Room, player: Player) {
  seats.set(socket.id, { room, player });
  void socket.join(channel(room));
  if (!room.hostId) room.hostId = socket.id;
  socket.emit("game:joined", { room: room.code } satisfies GameJoined);
  room.dirty = true;
  sendSnap(room);
  broadcastCount();
}

function removePlayer(room: Room, p: Player) {
  const index = room.players.indexOf(p);
  if (index < 0) return;
  room.players.splice(index, 1);
  if (p.grace) clearTimeout(p.grace);
  p.grace = null;
  seats.delete(p.socketId);
  void io.sockets.sockets.get(p.socketId)?.leave(channel(room));
  if (room.hostId === p.socketId) room.hostId = pickHost(room);
  if (!room.players.length) {
    if (room.phase === "playing") endRun(room);
    rooms.delete(room.code);
  } else {
    room.dirty = true;
    if (room.phase === "playing") checkOver(room);
  }
  broadcastCount();
}

// A visitor may sit in one room at a time; a seat left behind by a closed tab is released.
function freeSession(sessionId: string) {
  for (const room of rooms.values()) {
    for (const p of [...room.players]) {
      if (p.sessionId !== sessionId) continue;
      if (p.connected && isOpen(p.socketId)) return false;
      removePlayer(room, p);
    }
  }
  return true;
}

function join(socket: Socket, request: unknown) {
  if (!joins.take(socket.id)) return;
  const fail = (error: GameJoinError) => socket.emit("game:joined", { room: null, error } satisfies GameJoined);
  const { session } = visitorOf(socket);
  const req = (request ?? {}) as { mode?: unknown; room?: unknown };
  const current = seats.get(socket.id);

  if (req.mode === "create") {
    // A retried create from the same tab gets the room it already made.
    if (current) return socket.emit("game:joined", { room: current.room.code } satisfies GameJoined);
    if (!freeSession(session.id)) return fail("already-joined");
    if (rooms.size >= MAX_ROOMS) return fail("full");
    const room: Room = {
      code: newCode(), hostId: null, runId: null, phase: "lobby", wave: 0, next: 0, queue: [], spawnT: 0,
      score: 0, best: 0, players: [], zombies: new Map(), drops: new Map(), shots: [], events: [],
      hits: new Map(), booms: [], ids: 0, startedAt: 0, tick: 0, dirty: true,
    };
    rooms.set(room.code, room);
    const player = newPlayer(socket);
    room.players.push(player);
    spawnSpot(player, 0);
    return seat(socket, room, player);
  }

  if (req.mode !== "join" || typeof req.room !== "string" || !ROOM_RE.test(req.room)) return fail("invalid-room");
  if (current) {
    if (current.room.code === req.room) return socket.emit("game:joined", { room: req.room } satisfies GameJoined);
    return fail("already-joined");
  }
  const room = rooms.get(req.room);
  if (!room) return fail("not-found");

  const mine = room.players.find((p) => p.sessionId === session.id);
  if (mine) {
    if (mine.connected && isOpen(mine.socketId)) return fail("already-joined");
    // Reconnected within the grace period: take the seat back.
    if (mine.grace) clearTimeout(mine.grace);
    mine.grace = null;
    seats.delete(mine.socketId);
    if (room.hostId === mine.socketId || !room.hostId) room.hostId = socket.id;
    mine.socketId = socket.id;
    mine.connected = true;
    mine.firing = false;
    mine.inputSeq = undefined;
    mine.lastInput = performance.now();
    return seat(socket, room, mine);
  }

  if (!freeSession(session.id)) return fail("already-joined");
  if (room.phase !== "lobby") return fail("locked");
  if (room.players.length >= MAX_PLAYERS) return fail("full");
  const player = newPlayer(socket);
  room.players.push(player);
  spawnSpot(player, room.players.length - 1);
  seat(socket, room, player);
}

function disconnect(socketId: string) {
  const entry = seats.get(socketId);
  if (!entry) return;
  const { room, player } = entry;
  seats.delete(socketId);
  player.connected = false;
  player.firing = false;
  if (room.hostId === socketId) room.hostId = pickHost(room);
  player.grace = setTimeout(() => removePlayer(room, player), RECONNECT_GRACE_MS);
  room.dirty = true;
  broadcastCount();
}

// ---- lobby flow -----------------------------------------------------------

function start(socket: Socket) {
  const entry = seats.get(socket.id);
  if (!entry) return;
  const { room } = entry;
  if (room.phase !== "lobby" || room.hostId !== socket.id) return;
  if (!room.players.every((p) => p.connected && (p.socketId === socket.id || p.ready))) return;
  room.phase = "playing";
  room.runId = randomUUID();
  room.wave = 0;
  room.next = FIRST_WAVE_DELAY;
  room.queue = [];
  room.score = 0;
  room.startedAt = Date.now();
  room.zombies.clear();
  room.drops.clear();
  room.booms = [];
  room.players.forEach(resetPlayer);
  room.dirty = true;
}

function backToLobby(socket: Socket) {
  const entry = seats.get(socket.id);
  if (!entry) return;
  const { room } = entry;
  if (room.phase !== "over" || room.hostId !== socket.id) return;
  room.phase = "lobby";
  room.runId = null;
  room.wave = 0;
  room.next = 0;
  room.queue = [];
  room.score = 0;
  room.zombies.clear();
  room.drops.clear();
  room.booms = [];
  room.players.forEach((p, i) => {
    resetPlayer(p, i);
    p.ready = false;
  });
  room.dirty = true;
}

function onInput(socketId: string, input: unknown) {
  const entry = seats.get(socketId);
  if (!entry || !Array.isArray(input) || input.length < 4 || input.length > 6) return;
  const { room, player: p } = entry;
  const [x, z, a, fire, seq, runId] = input as unknown[];
  if (typeof x !== "number" || typeof z !== "number" || typeof a !== "number") return;
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(a)) return;

  // Inputs from before the current run started are stale.
  const current = runId === undefined || runId === room.runId;
  const now = performance.now();
  const elapsed = Math.min(0.5, (now - p.lastInput) / 1000);
  p.lastInput = now;
  p.budget = Math.min(MOVE_CAP, p.budget + elapsed * PLAYER_SPEED * MOVE_SLACK);
  p.dashBudget = Math.min(DASH_DIST, p.dashBudget + elapsed * DASH_REFILL);

  if (room.phase === "playing" && current && !p.down) {
    p.a = Math.atan2(Math.sin(a), Math.cos(a));
    p.firing = fire === 1;
    const dx = x - p.x;
    const dz = z - p.z;
    const want = Math.hypot(dx, dz);
    if (want > 1e-6) {
      const step = Math.min(want, p.budget + p.dashBudget);
      const fromBudget = Math.min(p.budget, step);
      p.budget -= fromBudget;
      p.dashBudget = Math.max(0, p.dashBudget - (step - fromBudget));
      p.x += (dx / want) * step;
      p.z += (dz / want) * step;
      collide(p, PLAYER_R);
    }
  } else {
    p.firing = false;
  }
  if (typeof seq === "number" && Number.isSafeInteger(seq) && seq > (p.inputSeq ?? 0)) p.inputSeq = seq;
}

// ---- simulation -----------------------------------------------------------

function pickType(wave: number) {
  const weights = [
    1,
    wave >= 2 ? Math.min(0.8, 0.2 + wave * 0.05) : 0,
    wave >= 4 ? Math.min(0.25, 0.04 + wave * 0.012) : 0,
    wave >= 3 ? 0.14 : 0,
  ];
  const types = [Z_WALKER, Z_RUNNER, Z_BRUTE, Z_BOOMER];
  let roll = Math.random() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return types[i];
  }
  return Z_WALKER;
}

function startWave(room: Room) {
  room.wave++;
  const n = Math.max(1, room.players.length);
  const count = Math.round((4 + room.wave * 3) * (1 + (n - 1) * 0.6));
  const queue: number[] = [];
  for (let i = 0; i < count; i++) queue.push(pickType(room.wave));
  if (room.wave % 5 === 0) queue.splice(Math.min(4, queue.length), 0, Z_BOSS);
  room.queue = queue;
  room.spawnT = 0.4;
}

function spawnPoint(room: Room, r: number) {
  const targets = room.players.filter(active);
  const edge = ARENA - r - 0.5;
  let point = { x: edge, z: 0 };
  for (let tries = 0; tries < 12; tries++) {
    const t = (Math.random() * 2 - 1) * (ARENA - 2);
    const side = randomInt(4);
    point = side === 0 ? { x: t, z: -edge } : side === 1 ? { x: edge, z: t } : side === 2 ? { x: t, z: edge } : { x: -edge, z: t };
    if (targets.every((p) => dist(p, point) > 9)) break;
  }
  collide(point, r);
  return point;
}

function spawn(room: Room, type: number) {
  const cfg = ZOMBIES[type];
  const n = Math.max(1, room.players.length);
  const hpScale = type === Z_BOSS
    ? (1 + (room.wave / 5 - 1) * 0.6) * (1 + (n - 1) * 0.6)
    : (1 + (room.wave - 1) * 0.09) * (1 + (n - 1) * 0.25);
  const hp = Math.round(cfg.hp * hpScale);
  const { x, z } = spawnPoint(room, cfg.r);
  const id = ++room.ids;
  room.zombies.set(id, {
    id, type, x, z, r: cfg.r, hp, max: hp,
    speed: cfg.speed * (1 + Math.min(0.25, (room.wave - 1) * 0.015)),
    dmg: cfg.dmg, atk: 0.6, side: id % 2 ? 1 : -1, stuck: 0,
  });
}

function addDrop(room: Room, type: number, x: number, z: number) {
  if (room.drops.size >= MAX_DROPS) return;
  const point = { x, z };
  collide(point, 0.4);
  const id = ++room.ids;
  room.drops.set(id, { id, type, x: point.x, z: point.z, ttl: DROP_TTL });
}

function maybeDrop(room: Room, zed: Zombie) {
  if (zed.type === Z_BOSS) {
    addDrop(room, D_HEALTH, zed.x + 0.9, zed.z);
    addDrop(room, Math.random() < 0.5 ? D_SHOTGUN : D_SMG, zed.x - 0.9, zed.z);
    return;
  }
  const bonus = zed.type === Z_BRUTE ? 2.5 : 1;
  const roll = Math.random();
  const type = roll < 0.006 * bonus ? D_NUKE
    : roll < 0.05 * bonus ? D_HEALTH
    : roll < 0.08 * bonus ? D_SHOTGUN
    : roll < 0.11 * bonus ? D_SMG
    : -1;
  if (type >= 0) addDrop(room, type, zed.x, zed.z);
}

function killZombie(room: Room, zed: Zombie, by: Player | null, explode: boolean) {
  if (!room.zombies.delete(zed.id)) return;
  room.score += ZOMBIES[zed.type].score;
  if (by) by.kills++;
  if (zed.type === Z_BOOMER && explode) room.booms.push({ x: zed.x, z: zed.z, by });
  maybeDrop(room, zed);
}

function damageZombie(room: Room, zed: Zombie, damage: number, by: Player | null, explode = true) {
  if (!room.zombies.has(zed.id) || damage <= 0) return;
  zed.hp -= damage;
  const hit = room.hits.get(zed.id);
  if (hit) hit.damage += damage;
  else room.hits.set(zed.id, { x: r2(zed.x), z: r2(zed.z), type: zed.type, damage });
  if (zed.hp <= 0) killZombie(room, zed, by, explode);
}

function hurtPlayer(p: Player, damage: number) {
  if (p.down || !p.connected || damage <= 0) return;
  p.hp -= damage;
  if (p.hp <= 0) {
    p.hp = 0;
    p.down = true;
    p.rev = 0;
    p.firing = false;
  }
}

function fire(room: Room) {
  room.players.forEach((p, index) => {
    p.fireCd -= DT * 1000;
    if (!active(p) || !p.firing) {
      if (p.fireCd < 0) p.fireCd = 0;
      return;
    }
    for (let guard = 0; p.fireCd <= 0 && guard < 4; guard++) {
      const weapon = WEAPONS[p.w];
      p.fireCd += weapon.cd;
      for (let i = 0; i < weapon.pellets; i++) {
        const angle = p.a + (Math.random() - 0.5) * weapon.spread;
        const { dist: length, hit } = castRay(p.x, p.z, angle, weapon.range, room.zombies.values());
        room.shots.push(index, r2(p.x), r2(p.z), r2(angle), r2(length));
        if (hit) damageZombie(room, hit, weapon.dmg, p);
      }
      if (p.w !== 0 && --p.ammo <= 0) {
        p.w = 0;
        p.ammo = Infinity;
      }
    }
  });
}

function moveZombies(room: Room) {
  const targets = room.players.filter(active);
  const list = [...room.zombies.values()];
  for (const zed of list) {
    if (!room.zombies.has(zed.id)) continue;
    zed.atk = Math.max(0, zed.atk - DT);
    let target: Player | null = null;
    let best = Infinity;
    for (const p of targets) {
      const d = dist(p, zed);
      if (d < best) {
        best = d;
        target = p;
      }
    }
    if (!target) continue;
    const reach = zed.r + PLAYER_R;
    if (zed.type === Z_BOOMER && best <= reach + 0.45) {
      // Boomers burst next to a player; no score for the team.
      room.zombies.delete(zed.id);
      room.booms.push({ x: zed.x, z: zed.z, by: null });
      continue;
    }
    if (best > reach + 0.05) {
      const step = Math.min(zed.speed * DT, best - reach);
      let dx = (target.x - zed.x) / best;
      let dz = (target.z - zed.z) / best;
      if (zed.stuck > 0) {
        // Blocked by a pillar: walk around it.
        zed.stuck -= DT;
        const turn = zed.side * 1.1;
        [dx, dz] = [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)];
      }
      const fromX = zed.x;
      const fromZ = zed.z;
      zed.x += dx * step;
      zed.z += dz * step;
      collide(zed, zed.r);
      if (zed.stuck <= 0 && Math.hypot(zed.x - fromX, zed.z - fromZ) < step * 0.3) zed.stuck = 0.7;
    }
    if (best <= reach + 0.3 && zed.atk <= 0 && zed.dmg > 0) {
      hurtPlayer(target, zed.dmg);
      zed.atk = zed.type === Z_BOSS ? 1.1 : zed.type === Z_BRUTE ? 1.3 : 0.9;
    }
  }

  // Keep zombies from stacking; bigger ones get pushed less.
  const alive = [...room.zombies.values()];
  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    for (let j = i + 1; j < alive.length; j++) {
      const b = alive[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const min = a.r + b.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      const nx = d > 1e-4 ? dx / d : 1;
      const nz = d > 1e-4 ? dz / d : 0;
      const overlap = min - d;
      const wa = b.r / min;
      const wb = a.r / min;
      a.x -= nx * overlap * wa;
      a.z -= nz * overlap * wa;
      b.x += nx * overlap * wb;
      b.z += nz * overlap * wb;
    }
  }
  for (const zed of alive) collide(zed, zed.r);
}

function explode(room: Room) {
  for (let guard = 0; room.booms.length && guard < 64; guard++) {
    const boom = room.booms.shift()!;
    room.events.push(E_BOOM, r2(boom.x), r2(boom.z), 0);
    for (const p of room.players) {
      const d = dist(p, boom);
      const range = BOOM_RADIUS + PLAYER_R;
      if (d < range) hurtPlayer(p, Math.round(BOOM_PLAYER_DMG * (1 - (0.5 * d) / range)));
    }
    for (const zed of [...room.zombies.values()]) {
      if (dist(zed, boom) < BOOM_RADIUS + zed.r) damageZombie(room, zed, BOOM_ZOMBIE_DMG, boom.by);
    }
  }
  room.booms = [];
}

function giveWeapon(p: Player, w: number) {
  const ammo = WEAPONS[w].ammo;
  if (p.w === w) p.ammo = Math.min(ammo * 2, p.ammo + ammo);
  else {
    p.w = w;
    p.ammo = ammo;
  }
  p.fireCd = Math.min(p.fireCd, WEAPONS[w].cd);
}

function updateDrops(room: Room) {
  for (const drop of [...room.drops.values()]) {
    drop.ttl -= DT;
    if (drop.ttl <= 0) {
      room.drops.delete(drop.id);
      continue;
    }
    const picker = room.players.find((p) => active(p) && dist(p, drop) <= PICKUP_R);
    if (!picker) continue;
    room.drops.delete(drop.id);
    room.events.push(E_PICKUP, r2(drop.x), r2(drop.z), drop.type);
    if (drop.type === D_HEALTH) picker.hp = Math.min(PLAYER_HP, picker.hp + 50);
    else if (drop.type === D_SHOTGUN) giveWeapon(picker, 1);
    else if (drop.type === D_SMG) giveWeapon(picker, 2);
    else if (drop.type === D_NUKE) {
      room.events.push(E_NUKE, r2(drop.x), r2(drop.z), 0);
      for (const zed of [...room.zombies.values()]) {
        // The boss survives a nuke with a quarter of its health gone.
        damageZombie(room, zed, zed.type === Z_BOSS ? Math.round(zed.max * 0.25) : zed.hp, picker, false);
      }
    }
  }
}

function updateRevives(room: Room) {
  for (const p of room.players) {
    if (!p.down) {
      p.rev = 0;
      continue;
    }
    const helped = room.players.some((q) => q !== p && active(q) && dist(q, p) <= REVIVE_RANGE);
    if (!helped) {
      p.rev = Math.max(0, p.rev - DT / REVIVE_TIME);
      continue;
    }
    p.rev += DT / REVIVE_TIME;
    if (p.rev >= 1) {
      p.down = false;
      p.hp = REVIVE_HP;
      p.rev = 0;
      room.events.push(E_REVIVE, r2(p.x), r2(p.z), 0);
    }
  }
}

function clearWave(room: Room) {
  room.best = Math.max(room.best, room.wave);
  room.next = WAVE_BREAK;
  for (const p of room.players) {
    if (p.down) {
      p.down = false;
      p.hp = WAVE_CLEAR_HP;
      p.rev = 0;
      room.events.push(E_REVIVE, r2(p.x), r2(p.z), 0);
    } else {
      p.hp = Math.min(PLAYER_HP, p.hp + 15);
    }
  }
}

function checkOver(room: Room) {
  if (room.phase === "playing" && room.players.length && room.players.every((p) => p.down)) endRun(room);
}

function simulate(room: Room) {
  if (room.next > 0) {
    room.next = Math.max(0, room.next - DT);
    if (room.next === 0) startWave(room);
  }
  if (room.queue.length) {
    room.spawnT -= DT;
    const cap = 28 + 8 * room.players.filter((p) => p.connected).length;
    if (room.spawnT <= 0 && room.zombies.size < cap) {
      spawn(room, room.queue.shift()!);
      room.spawnT = Math.max(0.18, 1 - room.wave * 0.05) / Math.sqrt(Math.max(1, room.players.length));
    }
  }
  fire(room);
  moveZombies(room);
  explode(room);
  updateDrops(room);
  explode(room);
  updateRevives(room);
  if (room.wave > 0 && room.next === 0 && !room.queue.length && !room.zombies.size) clearWave(room);
  checkOver(room);
}

function step(room: Room) {
  room.tick++;
  room.shots = [];
  room.events = [];
  room.hits.clear();
  const anyone = room.players.some((p) => p.connected);
  // With everyone disconnected the run pauses until someone returns or the seats expire.
  if (room.phase === "playing" && anyone) simulate(room);
  if (!anyone) return;
  const every = room.phase === "playing" ? 1 : 4;
  if (room.dirty || room.tick % every === 0) {
    sendSnap(room);
    room.dirty = false;
  }
}

// ---- runs and the leaderboard ---------------------------------------------

function endRun(room: Room) {
  room.phase = "over";
  room.next = 0;
  room.queue = [];
  room.booms = [];
  for (const p of room.players) p.firing = false;
  room.best = Math.max(room.best, room.wave);
  serverBest = Math.max(serverBest, room.wave);
  room.dirty = true;
  const runId = room.runId;
  if (!runId || room.wave < 1) return;
  const players = room.players.map((p) => ({ sessionId: p.sessionId, name: p.name, color: p.color, avatar: p.avatar, kills: p.kills }));
  const duration = Math.round((Date.now() - room.startedAt) / 1000);
  query(
    "insert into game_runs (id, wave, score, duration, players) values ($1, $2, $3, $4, $5) on conflict (id) do nothing",
    [runId, room.wave, room.score, duration, JSON.stringify(players)],
  )
    .then(() => {
      boardCache.clear();
      io.emit("game:leaderboard-updated");
    })
    .catch((error: Error) => {
      console.error("[game] saving run failed:", error.message);
      io.to(channel(room)).emit("game:save-failed", { runId });
    });
}

function toEntry(row: RunRow, me: string): LeaderboardEntry {
  return {
    id: row.id,
    wave: row.wave,
    score: row.score,
    duration: row.duration,
    endedAt: row.ended_at.toISOString(),
    players: row.players.map((p) => ({ name: p.name, color: p.color, kills: p.kills, avatar: p.avatar, me: p.sessionId === me })),
  };
}

async function leaderboard(socket: Socket, data: unknown, ack: unknown) {
  if (typeof ack !== "function") return;
  const reply = ack as (result: LeaderboardReply) => void;
  if (!boards.take(socket.id)) return reply({ error: "Too many requests. Try again in a moment." });
  const period: LeaderboardPeriod = (data as { period?: unknown } | null)?.period === "week" ? "week" : "all";
  const since = period === "week" ? "ended_at > now() - interval '7 days'" : "true";
  const me = visitorOf(socket).session.id;
  try {
    let cached = boardCache.get(period);
    if (!cached || Date.now() - cached.at > 5_000) {
      const { rows } = await query<RunRow>(
        `select id, wave, score, duration, ended_at, players from game_runs where ${since}
         order by wave desc, score desc, ended_at asc limit 10`,
      );
      cached = { at: Date.now(), rows };
      boardCache.set(period, cached);
    }
    const { rows } = await query<RunRow>(
      `select id, wave, score, duration, ended_at, players from game_runs
       where ${since} and players @> $1::jsonb order by wave desc, score desc, ended_at asc limit 1`,
      [JSON.stringify([{ sessionId: me }])],
    );
    reply({ data: { entries: cached.rows.map((row) => toEntry(row, me)), personalBest: rows[0] ? toEntry(rows[0], me) : null } });
  } catch (error) {
    console.error("[game] leaderboard failed:", (error as Error).message);
    reply({ error: "The leaderboard is unavailable right now. Try again soon." });
  }
}

// ---- wiring ---------------------------------------------------------------

export async function startGame(server: Server) {
  io = server;
  try {
    const { rows } = await query<{ best: number }>("select coalesce(max(wave), 0)::int as best from game_runs");
    serverBest = rows[0]?.best ?? 0;
  } catch (error) {
    if ((error as Error).name !== "NoDatabase") console.error("[game] loading best wave failed:", (error as Error).message);
  }
  setInterval(() => {
    for (const room of rooms.values()) step(room);
  }, 1000 / TICK_HZ);
}

export function attachGame(socket: Socket) {
  socket.emit("game:count", seatedCount());
  socket.on("game:join", (request: unknown) => join(socket, request));
  socket.on("game:ready", (data: unknown) => {
    const entry = seats.get(socket.id);
    if (!entry || entry.room.phase !== "lobby") return;
    entry.player.ready = (data as { ready?: unknown } | null)?.ready === true;
    entry.room.dirty = true;
  });
  socket.on("game:start", () => start(socket));
  socket.on("game:lobby", () => backToLobby(socket));
  socket.on("game:leave", () => {
    const entry = seats.get(socket.id);
    if (entry) removePlayer(entry.room, entry.player);
  });
  socket.on("game:in", (input: unknown) => onInput(socket.id, input));
  socket.on("game:ping", (ack: unknown) => {
    if (typeof ack === "function") ack();
  });
  socket.on("game:leaderboard", (data: unknown, ack: unknown) => void leaderboard(socket, data, ack));
  socket.on("disconnect", () => {
    disconnect(socket.id);
    joins.drop(socket.id);
    boards.drop(socket.id);
  });
}

export const gameStats = () => ({ rooms: rooms.size, players: seatedCount() });
