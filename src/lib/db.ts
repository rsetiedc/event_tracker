import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = process.env.SIGNAL_DB_PATH || path.join(DATA_DIR, "signal.db");

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  uploaded_at TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  warnings TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'upload'
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  upload_id INTEGER NOT NULL REFERENCES uploads(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  event_date TEXT NOT NULL,
  event_type TEXT NOT NULL,
  timing TEXT NOT NULL,
  mode TEXT NOT NULL,
  audience TEXT NOT NULL,
  topic TEXT NOT NULL,
  registrations INTEGER,
  attendees INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date);
CREATE INDEX IF NOT EXISTS idx_events_upload ON events(upload_id);

CREATE TABLE IF NOT EXISTS search_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT NOT NULL,
  hits INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
`;

declare global {
  var __signalDeckDb: DatabaseSync | undefined;
}

export function getDb(): DatabaseSync {
  if (!globalThis.__signalDeckDb) {
    if (DB_PATH !== ":memory:") {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    db.exec(SCHEMA);
    const uploadCols = (db.prepare("PRAGMA table_info(uploads)").all() as { name: string }[]).map((c) => c.name);
    if (!uploadCols.includes("headers")) db.exec("ALTER TABLE uploads ADD COLUMN headers TEXT NOT NULL DEFAULT '[]'");
    if (!uploadCols.includes("mapping")) db.exec("ALTER TABLE uploads ADD COLUMN mapping TEXT NOT NULL DEFAULT '{}'");
    globalThis.__signalDeckDb = db;
  }
  return globalThis.__signalDeckDb;
}

export function resetDbForTests(): void {
  if (globalThis.__signalDeckDb) {
    globalThis.__signalDeckDb.close();
    globalThis.__signalDeckDb = undefined;
  }
}
