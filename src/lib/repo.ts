import { getDb } from "./db";
import type { EventRecord, ParsedEvent, UploadRecord } from "./types";

interface EventRow {
  id: number;
  upload_id: number;
  name: string;
  event_date: string;
  event_type: string;
  timing: string;
  mode: string;
  audience: string;
  topic: string;
  registrations: number | null;
  attendees: number;
}

interface UploadRow {
  id: number;
  filename: string;
  uploaded_at: string;
  row_count: number;
  skipped_count: number;
  warnings: string;
  source: string;
  headers: string;
  mapping: string;
}

function toEvent(r: EventRow): EventRecord {
  return {
    id: Number(r.id),
    uploadId: Number(r.upload_id),
    name: r.name,
    date: r.event_date,
    eventType: r.event_type,
    timing: r.timing,
    mode: r.mode,
    audience: r.audience,
    topic: r.topic,
    registrations: r.registrations == null ? null : Number(r.registrations),
    attendees: Number(r.attendees),
  };
}

function parseWarnings(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

function toUpload(r: UploadRow): UploadRecord {
  return {
    id: Number(r.id),
    filename: r.filename,
    uploadedAt: r.uploaded_at,
    rowCount: Number(r.row_count),
    skippedCount: Number(r.skipped_count),
    warnings: parseWarnings(r.warnings),
    source: r.source,
    headers: parseJson<string[]>(r.headers ?? "[]", []),
    mapping: parseJson<Record<string, number>>(r.mapping ?? "{}", {}),
  };
}

export function listEvents(): EventRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT id, upload_id, name, event_date, event_type, timing, mode, audience, topic, registrations, attendees
       FROM events ORDER BY event_date DESC, id DESC`,
    )
    .all() as unknown as EventRow[];
  return rows.map(toEvent);
}

export function listUploads(): UploadRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT id, filename, uploaded_at, row_count, skipped_count, warnings, source, headers, mapping
       FROM uploads ORDER BY uploaded_at DESC, id DESC`,
    )
    .all() as unknown as UploadRow[];
  return rows.map(toUpload);
}

export function createUpload(
  filename: string,
  events: ParsedEvent[],
  skippedCount: number,
  warnings: string[],
  source: string = "upload",
  headers: string[] = [],
  mapping: Record<string, number> = {},
): { upload: UploadRecord; inserted: number } {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN");
  try {
    const res = db
      .prepare(
        `INSERT INTO uploads (filename, uploaded_at, row_count, skipped_count, warnings, source, headers, mapping)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(filename, now, events.length, skippedCount, JSON.stringify(warnings), source, JSON.stringify(headers), JSON.stringify(mapping));
    const uploadId = Number(res.lastInsertRowid);
    const insert = db.prepare(
      `INSERT INTO events (upload_id, name, event_date, event_type, timing, mode, audience, topic, registrations, attendees, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const e of events) {
      insert.run(
        uploadId,
        e.name,
        e.date,
        e.eventType,
        e.timing,
        e.mode,
        e.audience,
        e.topic,
        e.registrations,
        e.attendees,
        now,
      );
    }
    db.exec("COMMIT");
    return {
      upload: {
        id: uploadId,
        filename,
        uploadedAt: now,
        rowCount: events.length,
        skippedCount,
        warnings,
        source,
        headers,
        mapping,
      },
      inserted: events.length,
    };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function logSearch(query: string, hits: number): void {
  try {
    const db = getDb();
    db.prepare("INSERT INTO search_log (query, hits, created_at) VALUES (?, ?, ?)").run(
      query.slice(0, 200),
      hits,
      new Date().toISOString(),
    );
  } catch (err) {
    console.error("search log failed", err);
  }
}

export function deleteUpload(id: number): boolean {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM events WHERE upload_id = ?").run(id);
    const res = db.prepare("DELETE FROM uploads WHERE id = ?").run(id);
    db.exec("COMMIT");
    return Number(res.changes) > 0;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
