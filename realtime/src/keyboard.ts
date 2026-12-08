// Shared press counts for the 3D keyboard's keycaps.
import type { Server, Socket } from "socket.io";
import { query } from "./db.js";
import { Limiter } from "./limits.js";

// Skill names from src/data/constants.ts in the frontend.
const SKILLS = [
  "c", "cpp", "java", "python", "js", "ts", "html", "css",
  "react", "nextjs", "tailwind", "nodejs", "express", "nestjs", "socketio", "fastapi",
  "flask", "langgraph", "gemini", "huggingface", "pytorch", "scikitlearn", "pandas", "pytest",
  "postgres", "mysql", "mongodb", "redis", "prisma", "sqlalchemy", "docker", "githubactions",
  "git", "github", "polygon", "solidity", "openzeppelin", "vercel", "render", "railway",
];
const known = new Set(SKILLS);

const counts = new Map<string, number>(SKILLS.map((skill) => [skill, 0]));
const unsaved = new Map<string, number>();
const changed = new Set<string>();
const presses = new Limiter(16, 8);
const syncs = new Limiter(5, 1);

export async function loadKeyboardCounts() {
  try {
    const { rows } = await query<{ skill: string; count: string }>("select skill, count from keyboard_counts");
    for (const row of rows) if (known.has(row.skill)) counts.set(row.skill, Number(row.count));
  } catch (error) {
    console.error("[keyboard] load failed:", (error as Error).message);
  }
}

export async function saveKeyboardCounts() {
  if (!unsaved.size) return;
  const batch = [...unsaved];
  unsaved.clear();
  try {
    await query(
      `insert into keyboard_counts (skill, count)
       select * from unnest($1::text[], $2::bigint[])
       on conflict (skill) do update set count = keyboard_counts.count + excluded.count`,
      [batch.map(([skill]) => skill), batch.map(([, count]) => count)],
    );
  } catch (error) {
    // Put the presses back so the next save includes them.
    for (const [skill, count] of batch) unsaved.set(skill, (unsaved.get(skill) ?? 0) + count);
    if ((error as Error).name !== "NoDatabase") console.error("[keyboard] save failed:", (error as Error).message);
  }
}

export function startKeyboard(io: Server) {
  // Coalesce broadcasts: at most one update per key every 250 ms.
  setInterval(() => {
    for (const skill of changed) io.emit("keyboard:count", { skill, count: counts.get(skill) ?? 0 });
    changed.clear();
  }, 250).unref();
  setInterval(() => void saveKeyboardCounts(), 5_000).unref();
}

export function attachKeyboard(socket: Socket) {
  let lastSequence = 0;

  socket.on("keyboard:sync", () => {
    if (!syncs.take(socket.id)) return;
    socket.emit("keyboard:counts", Object.fromEntries(counts));
  });

  socket.on("keyboard:press", (data: unknown) => {
    const { skill, sequence } = (data ?? {}) as { skill?: unknown; sequence?: unknown };
    if (typeof skill !== "string" || !known.has(skill)) return;
    // Sequence numbers only go up, so a replayed press is ignored.
    if (typeof sequence !== "number" || !Number.isSafeInteger(sequence) || sequence <= lastSequence) return;
    lastSequence = sequence;
    if (!presses.take(socket.id)) return;
    counts.set(skill, (counts.get(skill) ?? 0) + 1);
    unsaved.set(skill, (unsaved.get(skill) ?? 0) + 1);
    changed.add(skill);
  });

  socket.on("disconnect", () => {
    presses.drop(socket.id);
    syncs.drop(socket.id);
  });
}
