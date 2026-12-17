import Link from "next/link";
import PageHero from "@/components/page-hero";
import { SectionHead } from "@/components/bits";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { IconArrowRight, IconUpload } from "@/components/icons";
import { dateStamp, int } from "@/lib/format";
import { HEADER_ALIASES, type EventField } from "@/lib/normalize";
import { listEvents, listUploads } from "@/lib/repo";
import type { EventRecord, UploadRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

const FIELDS: { key: EventField; label: string; rule: string }[] = [
  { key: "name", label: "Event name", rule: "Kept as written in the sheet." },
  { key: "date", label: "Event date", rule: "Dates like “1st July 2026” or “20/08/25”; a range uses its start date." },
  { key: "event_type", label: "Event type", rule: "Normalised to Workshop, Hackathon, TEDx Talk, Talk Show… Blank becomes Other." },
  { key: "mode", label: "Mode", rule: "Hybrid, Online or Offline from the sheet text. Blank becomes Offline." },
  { key: "audience", label: "Audience", rule: "Normalised to Students, Faculty, Founders… Blank becomes General." },
  { key: "topic", label: "Topic", rule: "Normalised from the Domain column, else from the event name. Blank becomes General." },
  { key: "registrations", label: "Registrations", rule: "Stored only when the sheet has the column; never invented." },
  { key: "attendees", label: "Participants", rule: "The sheet's participant count, e.g. “216 participants as 36 teams” → 216." },
];

const DERIVED: { label: string; rule: string }[] = [
  { label: "Timing", rule: "Computed from the parsed event date: weekday or weekend." },
  { label: "Year", rule: "Computed from the parsed event date's calendar year." },
  { label: "Month", rule: "Computed from the parsed event date." },
  { label: "Size band", rule: "Computed from the participant count on that row." },
];

function sheetHeader(upload: UploadRecord, field: EventField): string | null {
  const idx = upload.mapping?.[field];
  if (idx == null || !upload.headers?.[idx]) return null;
  return upload.headers[idx];
}

export default function SourcesPage() {
  let uploads: UploadRecord[];
  let events: EventRecord[];
  try {
    uploads = listUploads();
    events = listEvents();
  } catch (err) {
    console.error("sources load failed", err);
    return (
      <main id="main">
        <PageHero eyebrow="Source trail" title="Every number, traced to a cell." lede="This page shows what was uploaded and what the database holds." />
        <section className="band band--flush-top">
          <div className="shell">
            <ErrorBlock body="The source trail could not reach the database." retryHref="/sources" />
          </div>
        </section>
      </main>
    );
  }

  const byUpload = new Map<number, { count: number; participants: number; first: string; last: string }>();
  for (const e of events) {
    const cur = byUpload.get(e.uploadId);
    if (!cur) byUpload.set(e.uploadId, { count: 1, participants: e.attendees, first: e.date, last: e.date });
    else {
      cur.count += 1;
      cur.participants += e.attendees;
      if (e.date < cur.first) cur.first = e.date;
      if (e.date > cur.last) cur.last = e.date;
    }
  }
  const totalParticipants = events.reduce((s, e) => s + e.attendees, 0);
  const totalSkipped = uploads.reduce((s, u) => s + u.skippedCount, 0);
  const dates = events.map((e) => e.date).sort();
  const derivedCount = uploads.filter((u) => u.headers.length > 0).length;

  return (
    <main id="main">
      <PageHero
        eyebrow="Source trail"
        title={
          <>
            Every number, <span className="accent">traced to a cell.</span>
          </>
        }
        lede="This section shows exactly what was uploaded: each sheet on file, the columns read from it, how those columns map to the stored fields, and the totals held in the database right now. Every chart and statistic on the site is calculated from these rows alone — nothing is estimated outside them."
        meta={[
          { label: "Sheets on file", value: String(uploads.length) },
          { label: "Rows stored", value: int(events.length) },
          { label: "Participants summed", value: int(totalParticipants) },
        ]}
      >
        <Link href="/data" className="btn btn--primary btn--pill">
          <IconUpload size={15} />
          Upload a sheet
        </Link>
        <Link href="/ledger" className="btn btn--ghost btn--pill">
          Open the event ledger <IconArrowRight size={15} />
        </Link>
      </PageHero>

      {uploads.length === 0 ? (
        <section className="band band--flush-top">
          <div className="shell">
            <EmptyBlock
              title="No sheets uploaded yet"
              body="Once a yearly event sheet is uploaded, its filename, column headers and field mapping appear here so you can check every figure against the source."
              action={
                <Link href="/data" className="btn btn--primary btn--pill">
                  <IconUpload size={15} />
                  Go to the Data page
                </Link>
              }
            />
          </div>
        </section>
      ) : (
        <>
          <section className="band band--flush-top">
            <div className="shell">
              <SectionHead
                index="01"
                kicker="Uploaded sheets and fields"
                title="What each sheet on file contained."
                lede="For every upload, the columns present in the sheet and which stored field each one feeds. Columns not mapped to a field are kept only as a note and never used in statistics."
                meta={`${int(uploads.length)} sheets`}
              />
              <div className="report-grid">
                {uploads.map((u) => {
                  const contrib = byUpload.get(u.id);
                  const mappedIdx = new Set(Object.values(u.mapping ?? {}));
                  const unused = u.headers.filter((_, i) => !mappedIdx.has(i));
                  return (
                    <div key={u.id} className="panel">
                      <div className="panel__head">
                        <span className="panel__title" style={{ whiteSpace: "normal" }}>
                          {u.filename}
                        </span>
                        <span className="section__meta">Uploaded {dateStamp(u.uploadedAt)}</span>
                      </div>
                      <dl className="quality-list">
                        <div>
                          <dt>Uploaded file name</dt>
                          <dd style={{ overflowWrap: "anywhere" }}>{u.filename}</dd>
                          <dd className="quality-list__note">as uploaded, unchanged</dd>
                        </div>
                        <div>
                          <dt>Rows in the database from this file</dt>
                          <dd>{int(contrib?.count ?? 0)}</dd>
                          <dd className="quality-list__note">
                            {contrib
                              ? `${dateStamp(contrib.first)} – ${dateStamp(contrib.last)} · ${int(contrib.participants)} participants`
                              : "no stored rows reference this upload"}
                          </dd>
                        </div>
                        <div>
                          <dt>Rows skipped at import</dt>
                          <dd>{int(u.skippedCount)}</dd>
                          <dd className="quality-list__note">
                            {u.skippedCount > 0
                              ? "unreadable dates or participant counts; listed on the Data page"
                              : "every data row was read"}
                          </dd>
                        </div>
                        <div>
                          <dt>Columns recorded in the sheet</dt>
                          <dd>{u.headers.length > 0 ? int(u.headers.length) : "Not recorded"}</dd>
                          <dd className="quality-list__note">
                            {u.headers.length > 0
                              ? u.headers.join(" · ")
                              : "this upload happened before column names were stored; re-upload it to record them"}
                          </dd>
                        </div>
                        {u.headers.length > 0 ? (
                          <div>
                            <dt>Sheet columns not used in statistics</dt>
                            <dd>{unused.length > 0 ? unused.join(", ") : "None"}</dd>
                            <dd className="quality-list__note">serial numbers, notes and other columns outside the mapped fields</dd>
                          </div>
                        ) : null}
                      </dl>
                      {u.headers.length > 0 ? (
                        <div className="year-table-wrap" style={{ marginTop: "var(--s3)" }}>
                          <table className="year-table">
                            <thead>
                              <tr>
                                <th scope="col">Stored field</th>
                                <th scope="col">Column in this sheet</th>
                              </tr>
                            </thead>
                            <tbody>
                              {FIELDS.map((f) => (
                                <tr key={f.key}>
                                  <td>{f.label}</td>
                                  <td style={{ whiteSpace: "normal" }}>{sheetHeader(u, f.key) ?? "— not in this sheet"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="band band--alt">
            <div className="shell">
              <SectionHead
                index="02"
                kicker="Field dictionary"
                title="How a sheet cell becomes a stored field."
                lede="Each stored field is read from the matching column header. If a column is missing, the field falls back to the stated value instead of being guessed from other rows."
              />
              <div className="year-table-wrap">
                <table className="year-table">
                  <caption className="section__meta" style={{ textAlign: "left", padding: "0 0 8px" }}>
                    Stored fields and the sheet headers recognised for each
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Stored field</th>
                      <th scope="col">Sheet headers recognised</th>
                      <th scope="col">Rule</th>
                    </tr>
                  </thead>
                  <tbody>
                    {FIELDS.map((f) => (
                      <tr key={f.key}>
                        <td>{f.label}</td>
                        <td style={{ whiteSpace: "normal" }}>{HEADER_ALIASES[f.key].join(", ")}</td>
                        <td style={{ whiteSpace: "normal" }}>{f.rule}</td>
                      </tr>
                    ))}
                    {DERIVED.map((d) => (
                      <tr key={d.label}>
                        <td>{d.label}</td>
                        <td style={{ whiteSpace: "normal" }}>Derived — not a sheet column</td>
                        <td style={{ whiteSpace: "normal" }}>{d.rule}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="section__lede" style={{ marginTop: "var(--s3)" }}>
                {derivedCount < uploads.length
                  ? "Some older uploads do not have their column names recorded yet; the field rules above still apply to their stored rows, and re-uploading the file records its headers here."
                  : "Every upload on file has its original column names recorded above."}
              </p>
            </div>
          </section>

          <section className="band">
            <div className="shell">
              <SectionHead
                index="03"
                kicker="Live totals from stored rows"
                title="The figures the rest of the site starts from."
                lede="These four numbers are read straight from the events table at page load. Every chart, factor average, trend and recommendation is computed from the same rows, and the ledger lists each one."
                meta={`${int(events.length)} rows`}
              />
              <div className="year-table-wrap">
                <table className="year-table">
                  <thead>
                    <tr>
                      <th scope="col">Figure</th>
                      <th scope="col">Value</th>
                      <th scope="col">Built from</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Events stored</td>
                      <td>{int(events.length)}</td>
                      <td style={{ whiteSpace: "normal" }}>Count of rows in the events table</td>
                    </tr>
                    <tr>
                      <td>Participants summed</td>
                      <td>{int(totalParticipants)}</td>
                      <td style={{ whiteSpace: "normal" }}>Sum of the participants field across those rows</td>
                    </tr>
                    <tr>
                      <td>Date range covered</td>
                      <td>{dates.length > 0 ? `${dateStamp(dates[0])} – ${dateStamp(dates[dates.length - 1])}` : "—"}</td>
                      <td style={{ whiteSpace: "normal" }}>Earliest and latest event date parsed from the sheets</td>
                    </tr>
                    <tr>
                      <td>Rows skipped at import</td>
                      <td>{int(totalSkipped)}</td>
                      <td style={{ whiteSpace: "normal" }}>Sum of skipped rows across uploads on file — never counted in any figure</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: "var(--s4)", display: "flex", gap: "var(--s3)", flexWrap: "wrap" }}>
                <Link href="/ledger" className="btn btn--ghost btn--pill">
                  Inspect every stored row <IconArrowRight size={15} />
                </Link>
                <a href="/api/export?dataset=events" className="btn btn--ghost btn--pill">
                  Export stored rows as CSV
                </a>
              </div>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
