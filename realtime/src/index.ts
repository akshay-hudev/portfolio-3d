import http from "node:http";
import { Server } from "socket.io";
import { ALLOWED_ORIGINS, ALLOW_NO_ORIGIN, MAX_CONNECTIONS_PER_IP, PORT } from "./config.js";
import { migrate, pool } from "./db.js";
import { attachGame, gameStats, startGame } from "./game.js";
import { attachKeyboard, loadKeyboardCounts, saveKeyboardCounts, startKeyboard } from "./keyboard.js";
import { attachPresence, authenticate, onlineCount, pruneNotices } from "./presence.js";

const startedAt = Date.now();

const server = http.createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  if (req.method === "GET" && (path === "/" || path === "/healthz")) {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, online: onlineCount(), game: gameStats(), uptime: Math.round((Date.now() - startedAt) / 1000) }));
    return;
  }
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("Not found");
});

const originAllowed = (origin: string | undefined) =>
  origin ? ALLOWED_ORIGINS.includes(origin.replace(/\/+$/, "")) : ALLOW_NO_ORIGIN;

const io = new Server(server, {
  cors: { origin: ALLOWED_ORIGINS, methods: ["GET", "POST"] },
  // CORS doesn't cover WebSockets, so check the Origin header for every transport.
  allowRequest: (req, callback) => callback(null, originAllowed(req.headers.origin)),
  maxHttpBufferSize: 16_000,
  pingInterval: 20_000,
  pingTimeout: 20_000,
});

const perIp = new Map<string, number>();
const clientIp = (headers: http.IncomingHttpHeaders, fallback: string) => {
  const forwarded = headers["cf-connecting-ip"] ?? headers["true-client-ip"] ?? headers["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return value?.split(",")[0]?.trim() || fallback;
};

io.use((socket, next) => {
  const ip = clientIp(socket.handshake.headers, socket.handshake.address);
  const open = perIp.get(ip) ?? 0;
  if (open >= MAX_CONNECTIONS_PER_IP) return next(new Error("Too many connections from this network"));
  perIp.set(ip, open + 1);
  const release = () => {
    const left = (perIp.get(ip) ?? 1) - 1;
    if (left <= 0) perIp.delete(ip);
    else perIp.set(ip, left);
  };
  authenticate(socket).then(
    () => {
      socket.once("disconnect", release);
      next();
    },
    (error: Error) => {
      release();
      console.error("[server] authentication failed:", error.message);
      next(new Error("Could not start a session"));
    },
  );
});

io.on("connection", (socket) => {
  attachPresence(io, socket);
  attachKeyboard(socket);
  attachGame(socket);
});

async function main() {
  try {
    await migrate();
  } catch (error) {
    console.error("[db] migration failed, continuing without saved data:", (error as Error).message);
  }
  await loadKeyboardCounts();
  startKeyboard(io);
  await startGame(io);
  await pruneNotices();
  setInterval(() => void pruneNotices(), 6 * 60 * 60_000).unref();
  server.listen(PORT, () => {
    console.log(`[server] listening on :${PORT}, origins: ${ALLOWED_ORIGINS.join(", ")}`);
  });
}

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[server] ${signal}: saving and closing`);
  await saveKeyboardCounts();
  io.close();
  await pool?.end().catch(() => undefined);
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

void main();
