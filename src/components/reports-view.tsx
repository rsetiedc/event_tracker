"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { DashboardData } from "@/lib/types";
import { dateShort, int } from "@/lib/format";
import { buildAnnualNarrative } from "@/lib/reports";
import { SectionHead } from "./bits";
import { EmptyBlock } from "./states";
import { IconCheck } from "./icons";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function ReportsView({ data }: { data: DashboardData }) {
  const years = useMemo(() => data.years ?? [], [data]);
  const [selected, setSelected] = useState<string | null>(years.length ? years[years.length - 1].year : null);
  const [copied, setCopied] = useState<string | null>(null);

  const active = years.find((y) => y.year === selected) ?? years[years.length - 1] ?? null;
  const narrative = active ? buildAnnualNarrative(data, active) : "";

  async function handleCopy(kind: string, text: string) {
    const ok = await copyText(text);
    setCopied(ok ? kind : `${kind}-failed`);
    window.setTimeout(() => setCopied(null), 2200);
  }

  if (!data.hasData || !active) {
    return (
      <div className="shell band band--flush-top">
        <EmptyBlock
          title="No event sheets uploaded yet."
          body="Reports are written from the rows stored from your uploaded sheets. Upload a yearly event sheet on the Data page and the annual summaries, quality audit and CSV exports appear here."
          action={
            <Link href="/data" className="btn btn--accent btn--pill">
              Upload event sheet
            </Link>
          }
        />
      </div>
    );
  }

  const q = data.quality;

  return (
    <>
      <section className="band band--flush-top">
        <div className="shell">
          <SectionHead
            index="01"
            kicker="Annual documentation"
            title={active ? `${active.year} handover sheet.` : "Annual handover sheet."}
            lede="Pick a year, copy a ready-written summary for the annual report, and download the underlying rows. Every sentence is generated from the event rows dated in that year — no outside figures are added."
            meta={`${yearLabel(active.from)} → ${yearLabel(active.to)}`}
          />

          <div className="year-pills" role="group" aria-label="Choose a calendar year">
            {years.map((y) => (
              <button
                key={y.year}
                type="button"
                className="year-pill"
                aria-pressed={active.year === y.year}
                onClick={() => setSelected(y.year)}
              >
                {y.year} · {int(y.events)}
              </button>
            ))}
          </div>

          <div className="report-grid" style={{ marginTop: "var(--s5)" }}>
            <div className="panel">
              <div className="panel__head">
                <span className="panel__title">Annual summary text · {active.year}</span>
                <span className="section__meta">plain text, ready to paste</span>
              </div>
              <pre className="report-text">{narrative}</pre>
              <div className="report-actions">
                <button type="button" className="btn btn--primary btn--small btn--pill" onClick={() => void handleCopy("narrative", narrative)}>
                  {copied === "narrative" ? <IconCheck size={14} /> : null}
                  {copied === "narrative" ? "Copied" : "Copy summary"}
                </button>
                <a href={`/api/export?dataset=events&year=${encodeURIComponent(active.year)}`} className="btn btn--ghost btn--small btn--pill">
                  Download {active.year} events CSV
                </a>
                {copied === "narrative-failed" ? <span className="form-hint">Copy blocked by browser — select the text instead.</span> : null}
              </div>
            </div>

            <div className="panel">
              <div className="panel__head">
                <span className="panel__title">{active.year} at a glance</span>
                <span className="section__meta">from uploaded rows</span>
              </div>
              <dl className="quality-list">
                <div>
                  <dt>Events</dt>
                  <dd>{int(active.events)}</dd>
                  <dd className="quality-list__note">
                    {int(active.weekdayEvents)} weekday · {int(active.weekendEvents)} weekend
                  </dd>
                </div>
                <div>
                  <dt>Participants</dt>
                  <dd>{int(active.attendees)}</dd>
                  <dd className="quality-list__note">
                    avg {int(Math.round(active.avgAttendees))} · median {int(Math.round(active.medianAttendees))} per event
                  </dd>
                </div>
                <div>
                  <dt>Format</dt>
                  <dd>
                    {int(active.offlineEvents)} offline / {int(active.onlineEvents)} online
                  </dd>
                  <dd className="quality-list__note">hybrid rows counted separately from both</dd>
                </div>
                <div>
                  <dt>Largest event</dt>
                  <dd style={{ fontSize: "var(--t-sm)" }}>{active.topEvents[0]?.name ?? "—"}</dd>
                  <dd className="quality-list__note">
                    {active.topEvents[0]
                      ? `${dateShort(active.topEvents[0].date)} · ${int(active.topEvents[0].attendees)} participants`
                      : "no events in this year"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="year-table-wrap" style={{ marginTop: "var(--s5)" }}>
            <table className="year-table">
              <caption className="section__meta" style={{ textAlign: "left", padding: "0 0 8px" }}>
                Yearly summary · every year on file
              </caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Events</th>
                  <th scope="col">Participants</th>
                  <th scope="col">Avg / event</th>
                  <th scope="col">Median / event</th>
                  <th scope="col">Weekend</th>
                  <th scope="col">Online</th>
                  <th scope="col">Top type</th>
                  <th scope="col">Top topic</th>
                </tr>
              </thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.year} className={active.year === y.year ? "is-active" : undefined}>
                    <td>{y.year}</td>
                    <td>{int(y.events)}</td>
                    <td>{int(y.attendees)}</td>
                    <td>{int(Math.round(y.avgAttendees))}</td>
                    <td>{int(Math.round(y.medianAttendees))}</td>
                    <td>{int(y.weekendEvents)}</td>
                    <td>{int(y.onlineEvents)}</td>
                    <td style={{ whiteSpace: "normal" }}>{y.topTypes[0]?.value ?? "—"}</td>
                    <td style={{ whiteSpace: "normal" }}>{y.topTopics.find((t) => t.value !== "General")?.value ?? y.topTopics[0]?.value ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <SectionHead
            index="02"
            kicker="Data quality audit"
            title="What the sheets do and don't record."
            lede="Documentation teams can use this to see how many rows came from each file, what was skipped, and which columns are missing before the next upload."
          />
          <div className="report-grid">
            <div className="panel">
              <div className="panel__head">
                <span className="panel__title">Audit of uploaded sheets</span>
                <span className="section__meta">{int(q.rows)} event rows</span>
              </div>
              <dl className="quality-list">
                <div>
                  <dt>Source sheets</dt>
                  <dd>{int(q.uploads)}</dd>
                  <dd className="quality-list__note">{q.sources.join(", ") || "—"}</dd>
                </div>
                <div>
                  <dt>Rows skipped at import</dt>
                  <dd>{int(q.skippedRows)}</dd>
                  <dd className="quality-list__note">unreadable dates or participant counts; listed on the Data page</dd>
                </div>
                <div>
                  <dt>Registrations recorded</dt>
                  <dd>{q.registrationsRecorded === 0 ? "Not in sheet" : `${int(q.registrationsRecorded)} rows`}</dd>
                  <dd className="quality-list__note">{q.registrationsRecorded === 0 ? "show-up rate is not computed anywhere" : "show-up rate shown where recorded"}</dd>
                </div>
                <div>
                  <dt>Blank domain → General</dt>
                  <dd>{int(q.generalTopics)} events</dd>
                  <dd className="quality-list__note">excluded from topic trends and topic recommendations</dd>
                </div>
                <div>
                  <dt>Unmatched event type → Other</dt>
                  <dd>{int(q.otherTypes)} events</dd>
                  <dd className="quality-list__note">kept in totals, excluded from type recommendations</dd>
                </div>
                <div>
                  <dt>Zero-participant events</dt>
                  <dd>{int(q.zeroParticipantEvents)} events</dd>
                  <dd className="quality-list__note">counted as recorded; they pull averages down</dd>
                </div>
                <div>
                  <dt>Audience column</dt>
                  <dd>{q.singleValueAudience ? `Missing (all "${q.singleValueAudience}")` : `${data.overview.distinctValues.audience} groups`}</dd>
                  <dd className="quality-list__note">{q.singleValueAudience ? "add an audience column next year to compare groups" : "audience comparisons enabled"}</dd>
                </div>
              </dl>
            </div>
            <div className="panel">
              <div className="panel__head">
                <span className="panel__title">Exports & archive</span>
                <span className="section__meta">CSV · every row from the database</span>
              </div>
              <div className="report-links">
                <a href="/api/export?dataset=events" className="report-link">
                  <b>All events (.csv)</b>
                  <span>Every stored row with date, type, timing, mode, audience, topic and participants.</span>
                </a>
                <a href={`/api/export?dataset=events&year=${encodeURIComponent(active.year)}`} className="report-link">
                  <b>{active.year} events (.csv)</b>
                  <span>Only rows dated inside {active.year} — matches the summary above.</span>
                </a>
                <a href="/api/export?dataset=yearly" className="report-link">
                  <b>Yearly summary (.csv)</b>
                  <span>Events, participants, average and median per event, weekend/weekday and online/offline for every year.</span>
                </a>
                <a href="/api/export?dataset=factors" className="report-link">
                  <b>Factor table (.csv)</b>
                  <span>Every factor value with events, averages, medians, latest-vs-earlier change and trend label.</span>
                </a>
              </div>
            </div>
          </div>

          <div className="panel" style={{ marginTop: "var(--s5)" }}>
            <div className="panel__head">
              <span className="panel__title">Uploaded files</span>
              <span className="section__meta">{q.uploads} on record</span>
            </div>
            <div className="year-table-wrap" style={{ border: "none", borderRadius: 0 }}>
              <table className="year-table">
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">Uploaded</th>
                    <th scope="col">Rows stored</th>
                    <th scope="col">Rows skipped</th>
                  </tr>
                </thead>
                <tbody>
                  {data.uploads.map((u) => (
                    <tr key={u.id}>
                      <td style={{ whiteSpace: "normal", minWidth: 200 }}>{u.filename}</td>
                      <td>{u.uploadedAt.slice(0, 10)}</td>
                      <td>{int(u.rowCount)}</td>
                      <td>{int(u.skippedCount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function yearLabel(date: string | null): string {
  return date ? dateShort(date) : "—";
}
