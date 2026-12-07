// Runtime settings, all from environment variables.

const list = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);

export const PORT = Number(process.env.PORT) || 3001;

// Postgres connection string. Without it the server still runs, but chat,
// keyboard counts and the leaderboard are not saved.
export const DATABASE_URL = process.env.DATABASE_URL ?? "";

// Browser origins allowed to connect, comma separated.
export const ALLOWED_ORIGINS = list(process.env.ALLOWED_ORIGINS ?? "http://localhost:3000");

// Lets clients without an Origin header connect (local tests only).
export const ALLOW_NO_ORIGIN = process.env.ALLOW_NO_ORIGIN === "true";

// Optional. When unset, `/admin` in the chat replies that admin sign-in is off.
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";

// Names only the admin may use in chat (compared case-insensitively, spaces ignored).
export const RESERVED_NAMES = list(process.env.RESERVED_NAMES ?? "akshay,hmakshay,admin,moderator");

export const MAX_CONNECTIONS_PER_IP = Number(process.env.MAX_CONNECTIONS_PER_IP) || 12;
