"use client";

import { useRef, useState } from "react";
import type { UploadRecord } from "@/lib/types";
import { dateStamp, int } from "@/lib/format";
import { IconAlert, IconCheck, IconTrash, IconUpload } from "./icons";

interface Feedback {
  kind: "ok" | "err";
  message: string;
  details?: string[];
}

interface UploadResponse {
  upload: UploadRecord;
  headers: string[];
  mapping: Record<string, number>;
  error?: string;
}

const FIELD_BY_INDEX_LABEL: Record<string, string> = {
  name: "Event",
  date: "Date",
  event_type: "Event type",
  mode: "Mode",
  audience: "Audience",
  topic: "Topic",
  registrations: "Registrations",
  attendees: "Attendees",
};

const MAX_BYTES = 10 * 1024 * 1024;

export default function UploadPanel({
  uploads,
  onChanged,
  hasData,
}: {
  uploads: UploadRecord[];
  onChanged: () => Promise<void>;
  hasData: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setFeedback(null);
    const lower = file.name.toLowerCase();
    if (!/\.(xlsx|xlsm|csv|tsv)$/.test(lower)) {
      setFeedback({
        kind: "err",
        message: lower.endsWith(".xls")
          ? "Legacy .xls files are not supported. Open the workbook and save it as .xlsx or .csv, then upload again."
          : "That file type is not supported. Upload an .xlsx workbook or a .csv file.",
      });
      return;
    }
    if (file.size === 0) {
      setFeedback({ kind: "err", message: "That file is empty." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setFeedback({ kind: "err", message: "File is larger than 10 MB. Split the workbook and upload it in parts." });
      return;
    }

    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as Partial<UploadResponse>;
      if (!res.ok || !json.upload) {
        setFeedback({ kind: "err", message: json.error || "The sheet could not be imported. Check the column headers and try again." });
        return;
      }
      const mappingText = Object.entries(json.mapping ?? {})
        .map(([field, idx]) => `${FIELD_BY_INDEX_LABEL[field] ?? field} ← "${json.headers?.[idx] ?? "?"}"`)
        .join(" · ");
      const details: string[] = [];
      if (mappingText) details.push(`Columns read: ${mappingText}`);
      if (json.upload.skippedCount > 0) {
        details.push(`${json.upload.skippedCount} row${json.upload.skippedCount === 1 ? "" : "s"} skipped — see the sheet entry below.`);
      }
      setFeedback({
        kind: "ok",
        message: `Imported ${int(json.upload.rowCount)} event${json.upload.rowCount === 1 ? "" : "s"} from ${json.upload.filename}. The deck was recomputed from the database.`,
        details,
      });
      await onChanged();
    } catch {
      setFeedback({ kind: "err", message: "Network error while uploading. Check the connection and try again." });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete(id: number) {
    setDeleteError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/uploads/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(json.error || "Could not remove the sheet.");
        return;
      }
      setPendingDelete(null);
      setFeedback(null);
      await onChanged();
    } catch {
      setDeleteError("Network error while removing the sheet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="upload">
      <div style={{ display: "grid", gap: "var(--s4)" }}>
        <div
          className={`dropzone${dragging ? " is-over" : ""}${busy ? " is-busy" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <div className="dropzone__icon">
            <IconUpload size={20} />
          </div>
          <div className="dropzone__title">{busy ? "Reading the sheet…" : "Drop a yearly event sheet here"}</div>
          <p className="dropzone__hint">
            Or tap to choose a file. Every row becomes one event; the dashboard updates the moment each yearly sheet
            finishes importing.
          </p>
          <span className="dropzone__formats">.xlsx · .xlsm · .csv · max 10 MB</span>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xlsm,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            aria-label="Upload event sheet"
            disabled={busy}
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </div>

        {feedback ? (
          <div className={`upload-feedback upload-feedback--${feedback.kind}`} role={feedback.kind === "err" ? "alert" : "status"}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {feedback.kind === "ok" ? <IconCheck size={15} /> : <IconAlert size={15} />}
              <strong>{feedback.message}</strong>
            </div>
            {feedback.details && feedback.details.length > 0 ? (
              <ul>
                {feedback.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="panel">
          <div className="panel__head">
            <span className="panel__title">What the sheet needs</span>
            <a href="/api/workbook" className="btn btn--quiet btn--small" style={{ minHeight: 32 }}>
              Download blank template
            </a>
          </div>
          <div className="panel__body" style={{ paddingTop: "var(--s3)" }}>
            <table className="colspec">
              <tbody>
                <tr>
                  <td>
                    <span className="req">Required</span> Date
                  </td>
                  <td>Header “Date”, “Event date” or “Conducted on”. Real Excel dates, ISO (2026-03-14) or 14 Mar 2026. Numeric d/m/y is read day-first.</td>
                </tr>
                <tr>
                  <td>
                    <span className="req">Required</span> Participants
                  </td>
                  <td>Header “Participants”, “No. of Participants”, “Attendees” or “Present”. Whole numbers.</td>
                </tr>
                <tr>
                  <td>Event</td>
                  <td>“Event”, “Event name” or “Title”. Optional — rows without one are numbered.</td>
                </tr>
                <tr>
                  <td>Event type</td>
                  <td>“Event type”, “Type of the Event” or “Category”. Normalised into Workshop, Hackathon, TEDx Talk, Talk Show, Webinar and similar.</td>
                </tr>
                <tr>
                  <td>Mode</td>
                  <td>“Mode”, “Delivery” or “Venue”. Mapped to Online, Offline or Hybrid.</td>
                </tr>
                <tr>
                  <td>Audience</td>
                  <td>“Audience”, “Segment” or “Group”. Mapped to Students, Developers, Professionals, Founders and similar.</td>
                </tr>
                <tr>
                  <td>Topic</td>
                  <td>“Topic”, “Theme”, “Track” or “Domain of the Event”. GenAI, Frontend, Data Science and other tracks are grouped automatically; blank domains become General.</td>
                </tr>
                <tr>
                  <td>Registrations</td>
                  <td>“Registrations”, “Registered”, “Sign-ups” or “RSVPs”. Optional; only if present is a show-up rate shown. Without it, the dashboard reports participants per event and no rate.</td>
                </tr>
              </tbody>
            </table>
            <p className="form-hint" style={{ marginTop: "var(--s3)", maxWidth: "none" }}>
              Weekday vs weekend is always derived from the event date. Headers are matched ignoring case, spaces and
              punctuation; rows with an unreadable date or participant count are skipped and listed on the sheet entry.
            </p>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <span className="panel__title">Source sheets</span>
          <span className="section__meta">{uploads.length} loaded</span>
        </div>
        {uploads.length === 0 ? (
          <div className="empty-panel" style={{ border: "none", borderRadius: 0 }}>
            <h3>No sheets loaded</h3>
            <p>Upload a yearly event sheet to create the first records — one sheet for each year of events. Everything on this page is computed from what is stored here.</p>
          </div>
        ) : (
          <div className="sheet-list">
            {uploads.map((u) => {
              const partial = u.skippedCount > 0;
              const confirming = pendingDelete === u.id;
              return (
                <div className="sheet-row" key={u.id}>
                  <div style={{ minWidth: 0 }}>
                    <div className="sheet-row__name">
                      <span>{u.filename}</span>
                      <span className={`chip ${partial ? "chip--accent" : "chip--up"}`}>{partial ? "Partial" : "Clean"}</span>
                    </div>
                    <div className="sheet-row__meta">
                      <span>File: {u.filename}</span>
                      <span>{dateStamp(u.uploadedAt)}</span>
                      <span>{int(u.rowCount)} rows imported</span>
                      {u.skippedCount > 0 ? <span style={{ color: "var(--accent)" }}>{int(u.skippedCount)} skipped</span> : null}
                    </div>
                    {u.warnings.length > 0 ? (
                      <details style={{ marginTop: 8, fontSize: "var(--t-xs)", color: "var(--muted)" }}>
                        <summary style={{ cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: "var(--t-2xs)", letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--accent)", minHeight: 28, display: "flex", alignItems: "center" }}>
                          {u.warnings.length} import {u.warnings.length === 1 ? "note" : "notes"}
                        </summary>
                        <ul className="sheet-notes">
                          {u.warnings.slice(0, 8).map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                          {u.warnings.length > 8 ? <li>…and {u.warnings.length - 8} more.</li> : null}
                        </ul>
                      </details>
                    ) : null}
                  </div>
                  <div className="sheet-row__action">
                    {confirming ? (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="btn btn--small"
                          style={{ background: "var(--down)", color: "var(--accent-ink)", borderColor: "var(--down)" }}
                          disabled={busy}
                          onClick={() => void handleDelete(u.id)}
                        >
                          Remove {int(u.rowCount)} rows
                        </button>
                        <button type="button" className="btn btn--ghost btn--small" disabled={busy} onClick={() => setPendingDelete(null)}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--ghost btn--small btn--danger"
                        disabled={busy}
                        onClick={() => {
                          setDeleteError(null);
                          setPendingDelete(u.id);
                        }}
                        aria-label={`Remove ${u.filename}`}
                      >
                        <IconTrash size={14} />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {deleteError ? (
          <div className="upload-feedback upload-feedback--err" role="alert" style={{ margin: "var(--s3) var(--s4)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <IconAlert size={15} />
              <strong>{deleteError}</strong>
            </div>
          </div>
        ) : null}
        {hasData && uploads.length > 0 ? (
          <div className="table-foot" style={{ borderTop: "1px solid var(--border)" }}>
            <span>Removing a sheet deletes its rows and recomputes every number</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
