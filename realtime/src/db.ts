import pg from "pg";
import { DATABASE_URL } from "./config.js";

// pg already treats sslmode=require as verify-full; say so explicitly so the
// behaviour survives pg 9, which switches to libpq's weaker meaning.
const connectionString = DATABASE_URL.replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/, "$1verify-full");

export const pool = DATABASE_URL
  ? new pg.Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    })
  : null;

pool?.on("error", (error) => console.error("[db] idle client error:", error.message));

export class NoDatabase extends Error {
  constructor() {
    super("No database configured");
    this.name = "NoDatabase";
  }
}

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []) {
  if (!pool) throw new NoDatabase();
  return pool.query<T>(text, params);
}

const SCHEMA = `
create table if not exists sessions (
  id text primary key,
  token_hash text not null unique,
  name text not null,
  avatar text not null,
  color text not null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  last_join_at timestamptz
);

create table if not exists messages (
  id bigserial primary key,
  kind text not null default 'user',
  session_id text not null,
  username text not null,
  avatar text not null default '',
  color text,
  flag text not null default '??',
  country text not null default '',
  content text not null default '',
  reply_to bigint,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists messages_kind_id on messages (kind, id desc);

create table if not exists reactions (
  message_id bigint not null references messages (id) on delete cascade,
  emoji text not null,
  session_id text not null,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, emoji, session_id)
);

create table if not exists keyboard_counts (
  skill text primary key,
  count bigint not null default 0
);

create table if not exists game_runs (
  id uuid primary key,
  wave integer not null,
  score integer not null,
  duration integer not null,
  ended_at timestamptz not null default now(),
  players jsonb not null
);
create index if not exists game_runs_rank on game_runs (wave desc, score desc);
create index if not exists game_runs_ended on game_runs (ended_at desc);
create index if not exists game_runs_players on game_runs using gin (players jsonb_path_ops);
`;

export async function migrate() {
  if (!pool) {
    console.warn("[db] DATABASE_URL is not set: chat, keyboard counts and the leaderboard will not be saved.");
    return false;
  }
  await pool.query(SCHEMA);
  return true;
}
