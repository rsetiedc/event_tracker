"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DashboardData } from "@/lib/types";
import { dateShort, int } from "@/lib/format";
import { SectionHead } from "./bits";
import { BarList, ColumnChart, DonutChart, Heatmap } from "./charts";
import { EmptyBlock, ErrorBlock } from "./states";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function weekdayOf(date: string): number | null {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return Number.isNaN(dt.getTime()) ? null : dt.getUTCDay();
}

function signedPct(a: number | null, b: number | null): string {
  if (a == null || b == null || b <= 0) return "—";
  const r = Math.round(((a - b) / b) * 100);
  if (r === 0) return "±0%";
  return `${r > 0 ? "+" : "−"}${Math.abs(r)}%`;
}

export default function YearsDashboard({ data }: { data: DashboardData }) {
  const years = useMemo(() => data.years ?? [], [data]);
  const [selected, setSelected] = useState<string | null>(years.length ? years[years.length - 1].year : null);

  const active = years.find((y) => y.year === selected) ?? years[years.length - 1] ?? null;
  const activeIdx = active ? years.findIndex((y) => y.year === active.year) : -1;
  const prevYear = activeIdx > 0 ? years[activeIdx - 1] : null;

  const avgSeries = years.map((y) => ({
    label: y.year,
    value: Math.round(y.avgAttendees),
    hint: `${y.events} events · ${int(y.attendees)} participants`,
  }));
  const attendeesSeries = years.map((y) => ({ label: y.year, value: y.attendees, hint: `${y.events} events` }));

  const monthlySeries = active
    ? active.monthly.map((m) => ({ label: MONTH_LABELS[m.month - 1], value: m.attendees, hint: `${m.events} events` }))
    : [];
  const typeBars = active
    ? active.topTypes.map((t) => ({ label: t.value, value: t.attendees, sub: `· ${int(t.events)} ${t.events === 1 ? "event" : "events"}` }))
    : [];
  const topicBars = active
    ? active.topTopics.map((t) => ({ label: t.value, value: t.attendees, sub: `· ${int(t.events)} ${t.events === 1 ? "event" : "events"}` }))
    : [];

  const activeWeekdays = useMemo(() => {
    if (!active) return [];
    const counts = Array.from({ length: 7 }, () => ({ events: 0, attendees: 0 }));
    for (const e of active.topEvents) {
      const d = weekdayOf(e.date);
      if (d != null) {
        counts[d].events += 1;
        counts[d].attendees += e.attendees;
      }
    }
    return counts;
  }, [active]);

  if (!data.hasData || years.length === 0) {
    return (
      <div className="shell band band--flush-top">
        <EmptyBlock
          title="No event sheets uploaded yet."
          body="Upload your yearly event sheet on the Data page and each calendar year will get its own dashboard here — built only from the rows dated in that year."
          action={
            <Link className="btn btn--accent btn--pill" href="/data">
              Upload event sheet
            </Link>
          }
        />
      </div>
    );
  }

  const totalEvents = data.overview.events;
  const totalAttendees = data.overview.attendees;

  return (
    <>
      <section className="band band--flush-top">
        <div className="shell">
          <SectionHead
            index="01"
            kicker="Year-wise dashboard"
            title={active ? `Inside ${active.year}.` : "Pick a year."}
            lede="Every calendar year gets its own slice: events, participants, median room size, monthly spread, top event types, topics and biggest events — all summed from the event rows dated inside that year, and nothing else."
            meta={active?.from && active?.to ? `${active.from} → ${active.to}` : undefined}
          />

          <div className="year-pills" role="group" aria-label="Choose a calendar year">
            {years.map((y) => (
              <button
                key={y.year}
                type="button"
                className="year-pill"
                aria-pressed={active?.year === y.year}
                onClick={() => setSelected(y.year)}
              >
                {y.year} · {int(y.events)}
              </button>
            ))}
          </div>

          {active ? (
            <>
              <div className="kpis" style={{ marginTop: "var(--s4)" }}>
                <div className="kpi">
                  <span className="kpi__label">Events in {active.year}</span>
                  <span className="kpi__value">{int(active.events)}</span>
                  <span className="kpi__note">
                    {int(active.weekendEvents)} weekend · {int(active.weekdayEvents)} weekday
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Participants in {active.year}</span>
                  <span className="kpi__value">{int(active.attendees)}</span>
                  <span className="kpi__note">
                    {prevYear ? `${signedPct(active.attendees, prevYear.attendees)} vs ${prevYear.year}` : "earliest year on file"}
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Avg participants / event</span>
                  <span className="kpi__value">{int(Math.round(active.avgAttendees))}</span>
                  <span className="kpi__note">
                    {prevYear ? `${signedPct(active.avgAttendees, prevYear.avgAttendees)} vs ${prevYear.year} (${int(Math.round(prevYear.avgAttendees))})` : "no earlier year to compare"}
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Median participants / event</span>
                  <span className="kpi__value">{int(Math.round(active.medianAttendees))}</span>
                  <span className="kpi__note">
                    {active.avgAttendees > 0 && active.medianAttendees < active.avgAttendees * 0.7
                      ? "a few big events lift the average"
                      : "typical room size"}
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi__label">Online events</span>
                  <span className="kpi__value">{int(active.onlineEvents)}</span>
                  <span className="kpi__note">
                    {int(active.offlineEvents)} offline · {int(active.events - active.onlineEvents - active.offlineEvents)} hybrid
                  </span>
                </div>
              </div>

              <div className="viz-grid viz-grid--2" style={{ marginTop: "var(--s5)" }}>
                <article className="viz-panel">
                  <div className="viz-panel__head">
                    <span className="viz-panel__title">{active.year} — participants by month</span>
                    <span className="viz-panel__meta">sum of event rows dated in {active.year}</span>
                  </div>
                  <ColumnChart data={monthlySeries} color="var(--c5)" ariaLabel={`Participants by month in ${active.year}`} />
                </article>
                <article className="viz-panel">
                  <div className="viz-panel__head">
                    <span className="viz-panel__title">{active.year} — events by timing &amp; mode</span>
                    <span className="viz-panel__meta">{int(active.events)} events</span>
                  </div>
                  <div className="viz-grid viz-grid--2" style={{ marginTop: 0 }}>
                    <DonutChart
                      ariaLabel={`Events by timing in ${active.year}`}
                      centerValue={int(active.weekendEvents)}
                      centerLabel="weekend"
                      slices={[
                        { label: "Weekday", value: active.weekdayEvents, color: "var(--c1)" },
                        { label: "Weekend", value: active.weekendEvents, color: "var(--c2)" },
                      ]}
                    />
                    <DonutChart
                      ariaLabel={`Events by mode in ${active.year}`}
                      centerValue={int(active.onlineEvents)}
                      centerLabel="online"
                      slices={[
                        { label: "Offline", value: active.offlineEvents, color: "var(--c5)" },
                        { label: "Online", value: active.onlineEvents, color: "var(--c4)" },
                      ]}
                    />
                  </div>
                </article>
                <article className="viz-panel">
                  <div className="viz-panel__head">
                    <span className="viz-panel__title">{active.year} — participants by event type</span>
                    <span className="viz-panel__meta">all types · total participants</span>
                  </div>
                  <BarList items={typeBars} color="var(--c2)" ariaLabel={`Participants by event type in ${active.year}`} />
                </article>
                <article className="viz-panel">
                  <div className="viz-panel__head">
                    <span className="viz-panel__title">{active.year} — participants by topic</span>
                    <span className="viz-panel__meta">all topics · total participants</span>
                  </div>
                  <BarList items={topicBars} color="var(--c3)" ariaLabel={`Participants by topic in ${active.year}`} />
                </article>
                <article className="viz-panel viz-grid__span">
                  <div className="viz-panel__head">
                    <span className="viz-panel__title">{active.year} — biggest events</span>
                    <span className="viz-panel__meta">top {active.topEvents.length} by participant count</span>
                  </div>
                  <div className="year-table-wrap">
                    <table className="year-table">
                      <thead>
                        <tr>
                          <th scope="col">Event</th>
                          <th scope="col">Date</th>
                          <th scope="col">Day</th>
                          <th scope="col">Type</th>
                          <th scope="col">Topic</th>
                          <th scope="col">Participants</th>
                        </tr>
                      </thead>
                      <tbody>
                        {active.topEvents.map((e, i) => {
                          const wd = weekdayOf(e.date);
                          return (
                            <tr key={`${e.name}-${e.date}-${i}`}>
                              <td style={{ whiteSpace: "normal", minWidth: 180 }}>{e.name}</td>
                              <td>{dateShort(e.date)}</td>
                              <td>{wd != null ? WEEKDAY_LABELS[wd] : "—"}</td>
                              <td>{e.eventType}</td>
                              <td>{e.topic}</td>
                              <td style={{ color: "var(--accent-text)" }}>{int(e.attendees)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </article>
                <article className="viz-panel viz-grid__span">
                  <div className="viz-panel__head">
                    <span className="viz-panel__title">{active.year} — month × events heatmap</span>
                    <span className="viz-panel__meta">the same year across the calendar</span>
                  </div>
                  <Heatmap
                    rows={[{ year: active.year, cells: active.monthly.map((m) => ({ month: m.month, events: m.events, attendees: m.attendees })) }]}
                    ariaLabel={`Participants and events by month in ${active.year}`}
                  />
                </article>
              </div>

              <p className="viz__note" style={{ marginTop: "var(--s3)" }}>
                Weekday figures on the biggest-events table are derived from the event dates; the full pooled weekday
                chart for every year is on the{" "}
                <Link href="/" style={{ color: "var(--accent-text)" }}>
                  overview
                </Link>
                .
              </p>
            </>
          ) : null}
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <SectionHead
            index="02"
            kicker="Across years"
            title="Year on year, side by side."
            lede="Compare every calendar year on file. Averages use only the events dated in that year; the participant total is their sum."
          />
          <div className="viz-grid viz-grid--2">
            <article className="viz-panel">
              <div className="viz-panel__head">
                <span className="viz-panel__title">Avg participants per event by year</span>
                <span className="viz-panel__meta">every year on file</span>
              </div>
              <ColumnChart data={avgSeries} color="var(--c1)" ariaLabel="Average participants per event by year" />
            </article>
            <article className="viz-panel">
              <div className="viz-panel__head">
                <span className="viz-panel__title">Total participants by year</span>
                <span className="viz-panel__meta">sum of event rows per year</span>
              </div>
              <ColumnChart data={attendeesSeries} color="var(--c5)" ariaLabel="Total participants by year" />
            </article>
          </div>

          <div className="year-table-wrap" style={{ marginTop: "var(--s5)" }}>
            <table className="year-table">
              <caption className="section__meta" style={{ textAlign: "left", padding: "0 0 8px" }}>
                Year comparison · all figures from uploaded rows
              </caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Events</th>
                  <th scope="col">Participants</th>
                  <th scope="col">Avg / event</th>
                  <th scope="col">Median / event</th>
                  <th scope="col">Share of events</th>
                  <th scope="col">Share of participants</th>
                  <th scope="col">Avg vs previous</th>
                </tr>
              </thead>
              <tbody>
                {years.map((y, i) => {
                  const prev = i > 0 ? years[i - 1] : null;
                  return (
                    <tr key={y.year} className={active?.year === y.year ? "is-active" : undefined}>
                      <td>{y.year}</td>
                      <td>{int(y.events)}</td>
                      <td>{int(y.attendees)}</td>
                      <td>{int(Math.round(y.avgAttendees))}</td>
                      <td>{int(Math.round(y.medianAttendees))}</td>
                      <td>{Math.round((y.events / totalEvents) * 100)}%</td>
                      <td>{Math.round((y.attendees / totalAttendees) * 100)}%</td>
                      <td>{prev ? signedPct(y.avgAttendees, prev.avgAttendees) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
