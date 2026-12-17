"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardData, Recommendation, TrendFlag } from "@/lib/types";
import { dateShort, int } from "@/lib/format";
import { YearlyChart, Sparkline, BarList, ColumnChart, DonutChart, Heatmap } from "./charts";
import { SectionHead, TrendChip } from "./bits";
import { EmptyBlock, ErrorBlock, LoadingDeck } from "./states";
import { IconAlert, IconArrowRight, IconRefresh, IconUpload } from "./icons";

const EXPLORE = [
  {
    href: "/factors",
    index: "01",
    kicker: "Factor explorer",
    title: "Five factors, ranked on participants.",
    copy: "Compare event type, weekday or weekend, mode, audience and topic by average participants per event — with sample size and trend beside every value.",
    featured: true,
  },
  {
    href: "/years",
    index: "02",
    kicker: "Year-wise view",
    title: "One dashboard per calendar year.",
    copy: "Pick a year to see its events, participants, monthly spread, top event types, topics and biggest nights — straight from rows dated in that year.",
  },
  {
    href: "/planner",
    index: "03",
    kicker: "Planner",
    title: "Plan the next event against your own history.",
    copy: "Set the five factors and get expected participants, a likely headcount range and each factor's contribution — no registration guesswork.",
  },
  {
    href: "/reports",
    index: "04",
    kicker: "Reports & documentation",
    title: "Annual summaries, ready to hand over.",
    copy: "Auto-written yearly summaries with copy buttons, a data-quality audit of the sheets and one-click CSV exports for documentation.",
  },
  {
    href: "/data",
    index: "05",
    kicker: "Source sheets",
    title: "Upload a sheet. The deck recomputes.",
    copy: "Drop in the yearly event sheet your team already keeps. Rows are validated, normalised and stored, and every number refreshes.",
  },
  {
    href: "/ledger",
    index: "06",
    kicker: "Event ledger",
    title: "Every event behind the numbers.",
    copy: "Filter the raw records by year, type, timing, mode, audience or topic to sanity-check a total before it goes into a budget meeting.",
  },
  {
    href: "/method",
    index: "07",
    kicker: "Method",
    title: "How the forecast earns its confidence.",
    copy: "Age-weighted averages, shrunk factor effects, the trend threshold and why this deck never shows a show-up rate.",
  },
];

const REC_KIND: Record<Recommendation["kind"], string> = {
  programme: "Programme",
  timing: "Timing",
  topic: "Topic",
  format: "Format",
  season: "Season",
  risk: "Watch",
  ops: "Operations",
};

function signedPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100);
  if (rounded === 0) return "±0%";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}%`;
}

function Hero({ data }: { data: DashboardData | null }) {
  const hasData = Boolean(data?.hasData);
  const o = data?.overview;
  const yearly = data ? data.yearly : [];
  const topFlag: TrendFlag | undefined = data?.flags[0];
  const delta = o?.deltaPct ?? null;

  return (
    <section className="home-hero" id="top">
      <div className="home-hero__glow" aria-hidden="true" />
      <div className="shell home-hero__inner">
        <span className="eyebrow">Participant analytics / from your sheets only</span>
        <h1>
          Know what <em>fills the room</em>, before you book it.
        </h1>
        <p className="home-hero__copy">
          Upload one event sheet per year and see participants per event broken down by event type, weekday or weekend,
          online or offline, and topic. Every figure comes from the rows you uploaded — trends, recommendations and
          the planner included.
        </p>
        <div className="home-hero__actions">
          <Link href="/data" className="btn btn--primary btn--pill">
            <IconUpload size={15} />
            Upload event sheet
          </Link>
          <Link href="/planner" className="btn btn--ghost btn--pill">
            Plan the next event
            <IconArrowRight size={15} />
          </Link>
        </div>

        <div className="console home-hero__shot" aria-label="Signal summary">
          <div className="console__head">
            <span>Signal / {o?.latestYear ? `year ${o.latestYear}` : "latest year"}</span>
            <span style={{ color: delta != null && delta > 0 ? "var(--up)" : delta != null && delta < 0 ? "var(--down)" : "var(--faint)" }}>
              {delta == null ? "—" : `${signedPct(delta)} participants/event vs earlier`}
            </span>
          </div>
          {hasData && o ? (
            <>
              <div className="console__body">
                <div className="console__primary">
                  <div className="console__figure">
                    <span className="console__figure-label">Avg participants / event · {o.latestYear}</span>
                    <div className="console__figure-value">
                      {o.latestYearAvg != null ? int(Math.round(o.latestYearAvg)) : "—"}
                      <small>participants</small>
                    </div>
                  </div>
                  <div className="console__delta">
                    <span style={{ color: delta != null && delta > 0 ? "var(--up)" : delta != null && delta < 0 ? "var(--down)" : "var(--muted)" }}>
                      {signedPct(delta)}
                    </span>
                    <span>
                      {o.latestYearAvg != null && o.priorYearAvg != null
                        ? `${o.priorYear}: ${int(Math.round(o.priorYearAvg))} avg`
                        : "no earlier-year sheet"}
                    </span>
                  </div>
                </div>
                {yearly.length > 1 ? <Sparkline points={yearly} /> : null}
              </div>
              <div className="ticker">
                <span className="ticker__tag">{topFlag ? "▲ TOP SHIFT" : "STABLE"}</span>
                <span className="ticker__text">
                  {topFlag ? (
                    <>
                      <b>{topFlag.value}</b> ({topFlag.dimensionLabel.toLowerCase()}) {signedPct(topFlag.deltaPct)} avg
                      participants vs earlier · {topFlag.recentEvents} events in {o.latestYear} · baseline{" "}
                      {int(Math.round(topFlag.baselineAvg))} → {int(Math.round(topFlag.recentAvg))}
                    </>
                  ) : (
                    "No factor clears the ±20% and ±5 participants threshold between your latest year and earlier sheets."
                  )}
                </span>
              </div>
            </>
          ) : (
            <div className="console__body">
              <div className="console__figure">
                <span className="console__figure-label">Avg participants / event</span>
                <div className="console__figure-value" style={{ color: "var(--faint)" }}>
                  ——
                  <small>awaiting first upload</small>
                </div>
              </div>
              <p className="console__fail" style={{ color: "var(--muted)", fontSize: "var(--t-sm)", maxWidth: "42ch" }}>
                Open the Data page and load a yearly event sheet. This panel fills with that year's real participant
                average, its shift against earlier years and the strongest movement in the data.
              </p>
            </div>
          )}
        </div>

        <dl className="home-hero__stats">
          <div>
            <dt>Data window</dt>
            <dd>{hasData && o?.from && o?.to ? `${dateShort(o.from)} → ${dateShort(o.to)}` : "Waiting for a sheet"}</dd>
          </div>
          <div>
            <dt>Events indexed</dt>
            <dd>{hasData ? int(o!.events) : "0"}</dd>
          </div>
          <div>
            <dt>Trend rule</dt>
            <dd>±20% &amp; ±5 participants</dd>
          </div>
          <div>
            <dt>Forecast model</dt>
            <dd>5 factors · participants</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function StatBand({ data }: { data: DashboardData }) {
  const o = data.overview;
  const delta = o.deltaPct;
  return (
    <section id="overview" className="band band--tight" aria-label="Participants overview">
      <div className="shell">
        <div className="stat-band">
          <div className="stat-band__item">
            <span className="stat-band__label">Events analysed</span>
            <span className="stat-band__value num">{int(o.events)}</span>
            <span className="stat-band__note">
              {dateShort(o.from)} → {dateShort(o.to)}
            </span>
          </div>
          <div className="stat-band__item">
            <span className="stat-band__label">Participants tracked</span>
            <span className="stat-band__value num">{int(o.attendees)}</span>
            <span className="stat-band__note">
              {o.registrations != null ? `${int(o.registrations)} registrations on record` : "sum of sheet participant counts"}
            </span>
          </div>
          <div className="stat-band__item">
            <span className="stat-band__label">Avg participants / event</span>
            <span className="stat-band__value num">{int(Math.round(o.avgAttendees))}</span>
            <span className="stat-band__note">median {int(Math.round(o.medianAttendees))} across all events</span>
          </div>
          <div className="stat-band__item">
            <span className="stat-band__label">Latest year vs earlier</span>
            <span
              className="stat-band__value num"
              style={{ color: delta == null ? "var(--muted)" : delta > 0 ? "var(--up)" : delta < 0 ? "var(--down)" : "var(--muted)" }}
            >
              {signedPct(delta)}
            </span>
            <span className="stat-band__note">
              {o.latestYearAvg != null
                ? `${o.latestYear}: ${int(Math.round(o.latestYearAvg))} avg` +
                  (o.deltaAvg != null ? ` vs ${int(Math.round(o.latestYearAvg - o.deltaAvg))} earlier` : "")
                : "needs an earlier year's sheet"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function RecommendationCard({ rec }: { rec: Recommendation }) {
  const confCls = rec.confidence === "high" ? "chip--up" : rec.confidence === "medium" ? "chip--accent" : "chip--neutral";
  return (
    <article className={`rec rec--${rec.kind}`}>
      <div className="rec__top">
        <span className="rec__kind">{REC_KIND[rec.kind]}</span>
        <span className={`chip ${confCls}`}>{rec.confidence} confidence</span>
      </div>
      <h3>{rec.title}</h3>
      <p className="rec__detail">{rec.detail}</p>
      <div className="rec__metric">
        <strong className="num">{rec.metric}</strong>
        <span>{rec.sample}</span>
      </div>
      <ul className="rec__evidence">
        {rec.evidence.map((e) => (
          <li key={e.label}>
            <span>{e.label}</span>
            <b className="num">{e.value}</b>
          </li>
        ))}
      </ul>
    </article>
  );
}

function FlagCard({ flag, referenceDate }: { flag: TrendFlag; referenceDate: string | null }) {
  const cls = flag.trend === "rising" ? "up" : flag.trend === "falling" ? "down" : "emerging";
  const baselineLabel = flag.trend === "emerging" ? "Earlier base" : "Baseline";
  const scale = Math.max(1, flag.recentAvg, flag.baselineAvg);
  return (
    <article className="flag">
      <div style={{ minWidth: 0 }}>
        <div className="flag__dim">
          {flag.dimensionLabel} · {referenceDate ? `latest year to ${dateShort(referenceDate)}` : "latest year"}
        </div>
        <div className="flag__value">{flag.value}</div>
      </div>
      <div style={{ display: "grid", justifyItems: "end", gap: 6 }}>
        <span className={`flag__delta flag__delta--${cls}`}>{signedPct(flag.deltaPct)}</span>
        <TrendChip trend={flag.trend} />
      </div>
      <div className="flag__detail">
        <span>
          LATEST <b>{int(Math.round(flag.recentAvg))}</b> avg/event · n={flag.recentEvents}
        </span>
        <span>
          {baselineLabel.toUpperCase()} <b>{int(Math.round(flag.baselineAvg))}</b> avg/event · n={flag.baselineEvents}
        </span>
      </div>
      <div className="flag__shift" aria-hidden="true">
        <span style={{ width: 44 }}>BASE</span>
        <div className="flag__bar">
          <i style={{ width: `${Math.max(2, Math.min(100, (flag.baselineAvg / scale) * 100))}%` }} />
        </div>
        <span style={{ width: 48 }}>LATEST</span>
        <div className="flag__bar">
          <i className={`is-${cls}`} style={{ width: `${Math.max(2, Math.min(100, (flag.recentAvg / scale) * 100))}%` }} />
        </div>
      </div>
    </article>
  );
}

function MomentumReadout({ data }: { data: DashboardData }) {
  const points = data.yearly;
  const peak = points.reduce((a, b) => (b.avgAttendees > a.avgAttendees ? b : a), points[0]);
  const low = points.reduce((a, b) => (b.avgAttendees < a.avgAttendees ? b : a), points[0]);
  const latest = points[points.length - 1];
  const first = points[0];
  return (
    <div className="panel" style={{ display: "grid", gridTemplateRows: "auto 1fr auto" }}>
      <div className="panel__head">
        <span className="panel__title">Reading the curve</span>
        <span className="section__meta">
          {points.length} {points.length === 1 ? "year" : "years"} on file
        </span>
      </div>
      <div style={{ padding: "var(--s4)", display: "grid", gap: "var(--s3)", alignContent: "start" }}>
        <p style={{ color: "var(--text)", fontSize: "var(--t-sm)", lineHeight: 1.6 }}>
          Average participants per event moved from <strong className="num">{int(Math.round(first.avgAttendees))}</strong>{" "}
          in {first.label} to <strong className="num">{int(Math.round(latest.avgAttendees))}</strong> in {latest.label}.
          The latest year sits at <strong className="num">{int(Math.round(latest.avgAttendees))}</strong> participants
          per event across {latest.events} events.
        </p>
        <p style={{ color: "var(--muted)", fontSize: "var(--t-xs)", lineHeight: 1.55 }}>
          A single big event can lift a year&apos;s average. Compare the average with the median in the yearly table on
          the Years page before quoting a headline number.
        </p>
      </div>
      <dl className="readout">
        <div>
          <dt>Peak year avg</dt>
          <dd>
            {int(Math.round(peak.avgAttendees))} <span style={{ color: "var(--faint)", fontSize: "var(--t-2xs)" }}>{peak.label}</span>
          </dd>
        </div>
        <div>
          <dt>Low year avg</dt>
          <dd>
            {int(Math.round(low.avgAttendees))} <span style={{ color: "var(--faint)", fontSize: "var(--t-2xs)" }}>{low.label}</span>
          </dd>
        </div>
        <div>
          <dt>Median this year</dt>
          <dd>
            {int(Math.round(latest.medianAttendees))} <span style={{ color: "var(--faint)", fontSize: "var(--t-2xs)" }}>{latest.events} events</span>
          </dd>
        </div>
        <div>
          <dt>Participants on file</dt>
          <dd>{int(points.reduce((s, p) => s + p.attendees, 0))}</dd>
        </div>
      </dl>
    </div>
  );
}

export default function Dashboard({ initialData }: { initialData: DashboardData | null }) {
  const [data, setData] = useState<DashboardData | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialData ? null : "The dashboard has not loaded yet.");

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not refresh the dashboard.");
      setData(json as DashboardData);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialData) void refresh();
  }, [initialData, refresh]);

  const hasData = Boolean(data?.hasData);
  const momentumPoints = useMemo(() => (data ? data.yearly : []), [data]);

  return (
    <main id="main">
      <Hero data={data} />

      {error && data ? (
        <div className="shell" style={{ paddingTop: "var(--s4)" }}>
          <div
            className="upload-feedback upload-feedback--err"
            role="alert"
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <IconAlert size={15} />
              <strong>{error}</strong> — showing the last loaded data.
            </span>
            <button type="button" className="btn btn--ghost btn--small btn--pill" onClick={() => void refresh()} disabled={loading}>
              <IconRefresh size={14} />
              Retry
            </button>
          </div>
        </div>
      ) : null}

      {!data && loading ? <LoadingDeck /> : null}

      {!data && !loading && error ? (
        <section className="band">
          <div className="shell">
            <ErrorBlock
              title="The deck could not reach its data"
              body={`${error} The API route is /api/dashboard. Retry once the server is reachable.`}
              retryHref="/"
            />
          </div>
        </section>
      ) : null}

      {data && hasData ? <StatBand data={data} /> : null}

      {data && !hasData ? (
        <section className="band" aria-label="Start here">
          <div className="shell">
            <EmptyBlock
              title="No event sheets uploaded yet"
              body="The dashboard stays empty until you upload an event sheet. Start with one year's sheet on the Data page — an .xlsx or .csv with at least an Event Name, Event Date and No. of Participants column — or download the blank template, fill it in and drop it back. Every chart recomputes the moment each sheet lands."
              action={
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
                  <Link href="/data" className="btn btn--primary btn--pill">
                    <IconUpload size={15} />
                    Go to upload
                  </Link>
                  <a href="/api/workbook" className="btn btn--ghost btn--pill">
                    Download blank template
                  </a>
                </div>
              }
            />
          </div>
        </section>
      ) : null}

      {data && hasData ? (
        <section id="recommendations" className="band">
          <div className="shell">
            <SectionHead
              index="01"
              kicker="Recommendations"
              title="What the sheets say to do next."
              lede="Generated from the events on file each time a sheet is uploaded. Every recommendation carries the numbers behind it and its sample size — nothing is based on outside assumptions."
              meta={`${data.recommendations.length} generated from ${int(data.overview.events)} events`}
            />
            {data.recommendations.length > 0 ? (
              <div className="rec-grid">
                {data.recommendations.map((rec) => (
                  <RecommendationCard key={rec.id} rec={rec} />
                ))}
              </div>
            ) : (
              <EmptyBlock
                title="Not enough history for a recommendation yet"
                body="Recommendations need at least a few events in a category before they are shown. Upload another year's event sheet and they will appear here."
              />
            )}
          </div>
        </section>
      ) : null}

      <section id="flags" className="band band--alt">
        <div className="shell">
          <SectionHead
            index="02"
            kicker="Trend flags"
            title="What is moving, and by how much."
            lede="Every factor value is split into the latest calendar year and every earlier year on file. A change of at least 20% and 5 participants per event is flagged, so a fading topic cannot hide inside an all-time average."
            meta={data?.referenceDate ? `latest year ends ${dateShort(data.referenceDate)}` : undefined}
          />
          {data && hasData ? (
            data.flags.length > 0 ? (
              <div className="flags">
                {data.flags.map((f) => (
                  <FlagCard key={`${f.dimension}-${f.value}`} flag={f} referenceDate={data.referenceDate} />
                ))}
              </div>
            ) : (
              <EmptyBlock
                title="No factor crosses the trend threshold yet"
                body="Average participants per event in the latest year are within 20% (or within 5 participants) of the earlier baseline for every factor value. Upload another year's sheet after the next events to see a shift appear here."
              />
            )
          ) : (
            <EmptyBlock
              title="Flags appear after the first upload"
              body="Once your first event sheet is stored, each factor value is compared latest year vs earlier years and the strongest shifts are listed here."
              action={
                <Link href="/data" className="btn btn--ghost btn--pill">
                  Upload an event sheet <IconArrowRight size={15} />
                </Link>
              }
            />
          )}
        </div>
      </section>

      <section id="momentum" className="band">
        <div className="shell">
          <SectionHead
            index="03"
            kicker="Momentum"
            title="Is the rise broad, or one big night?"
            lede="Average participants per event for every calendar year on file. Use the median on the Years page to see whether a lift is sustained or carried by a single event."
          />
          {data && hasData && momentumPoints.length > 1 ? (
            <div className="split split--chart">
              <div className="panel">
                <div className="panel__head">
                  <span className="panel__title">Avg participants per event by year</span>
                  <span className="section__meta">
                    {momentumPoints[0].label} → {momentumPoints[momentumPoints.length - 1].label}
                  </span>
                </div>
                <div className="chart-wrap">
                  <YearlyChart points={momentumPoints} />
                </div>
                <div className="chart-legend">
                  <span>
                    <i />
                    Avg participants / event
                  </span>
                  <span>Hover a point for events and total participants</span>
                </div>
              </div>
              <MomentumReadout data={data} />
            </div>
          ) : data && hasData ? (
            <EmptyBlock
              title={`${momentumPoints[0]?.label ?? "Latest year"} sheet loaded`}
              body="Year-over-year momentum appears once a second calendar year is on file. Upload another year's event sheet to compare the two."
            />
          ) : (
            <EmptyBlock title="No yearly series yet" body="Once event sheets are uploaded, their yearly participation is plotted here." />
          )}
        </div>
      </section>

      {data && hasData ? <Breakdowns data={data} /> : null}

      {data && hasData ? <OpsTools data={data} /> : null}

      <section id="explore" className="band">
        <div className="shell">
          <SectionHead
            index="06"
            kicker="Explore the deck"
            title="Seven tools, one dataset."
            lede="The overview stays on this page. Open a section for the full explorer, yearly dashboards, planner, reports, upload desk, event ledger or the method behind every number."
          />
          <div className="explore-grid">
            {EXPLORE.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`explore-card${item.featured ? " explore-card--featured" : ""}`}
              >
                <span className="explore-card__kicker">
                  {item.index} · {item.kicker}
                </span>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
                <span className="explore-card__link">
                  Open section <IconArrowRight size={15} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="shell cta-band__inner">
          <span className="eyebrow">Your next venue decision</span>
          <h2>Bring your own sheet. Read the signal before you book.</h2>
          <p>
            One .xlsx or .csv is enough to rank every factor, flag the shifts that matter and test a planned event
            against your own history.
          </p>
          <div className="cta-band__actions">
            <Link href="/data" className="btn btn--primary btn--pill">
              <IconUpload size={15} />
              Upload event sheet
            </Link>
            <Link href="/method" className="btn btn--ghost btn--pill">
              Read the method <IconArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Breakdowns({ data }: { data: DashboardData }) {
  const typeItems = useMemo(
    () =>
      [...data.factors.eventType]
        .sort((a, b) => b.attendees - a.attendees)
        .map((f) => ({ label: f.value, value: f.attendees, sub: `· ${int(f.events)} ${f.events === 1 ? "event" : "events"}` })),
    [data],
  );
  const topicItems = useMemo(
    () =>
      [...data.factors.topic]
        .sort((a, b) => b.attendees - a.attendees)
        .map((f) => ({ label: f.value, value: f.attendees, sub: `· ${int(f.events)} ${f.events === 1 ? "event" : "events"}` })),
    [data],
  );
  const monthly = useMemo(() => {
    const totals = Array.from({ length: 12 }, (_, i) => ({ events: 0, attendees: 0 }));
    for (const y of data.years) {
      for (const m of y.monthly) {
        totals[m.month - 1].events += m.events;
        totals[m.month - 1].attendees += m.attendees;
      }
    }
    return totals.map((t, i) => ({ label: MONTH_LABELS[i], value: t.attendees, hint: `${t.events} events` }));
  }, [data]);

  const heatRows = useMemo(
    () => data.years.map((y) => ({ year: y.year, cells: y.monthly.map((m) => ({ month: m.month, events: m.events, attendees: m.attendees })) })),
    [data],
  );

  const timing = data.factors.timing;
  const mode = data.factors.mode;
  const totalEvents = data.overview.events;
  const topEvents = useMemo(
    () =>
      data.years
        .flatMap((y) => y.topEvents.map((e) => ({ ...e })))
        .sort((a, b) => b.attendees - a.attendees || a.date.localeCompare(b.date))
        .slice(0, 8),
    [data],
  );

  return (
    <section id="breakdowns" className="band band--alt">
      <div className="shell">
        <SectionHead
          index="04"
          kicker="Analytical breakdown"
          title="Where the participants actually come from."
          lede="Participant totals split by event type, topic, timing, mode and month — counted straight from every event row on file."
          meta={`${int(totalEvents)} events · ${int(data.overview.attendees)} participants`}
        />
        <div className="viz-grid viz-grid--2">
          <article className="viz-panel">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Participants by event type</span>
              <span className="viz-panel__meta">top 8 · total participants</span>
            </div>
            <BarList items={typeItems} color="var(--c2)" ariaLabel="Participants by event type" />
          </article>
          <article className="viz-panel">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Participants by topic</span>
              <span className="viz-panel__meta">top 8 · total participants</span>
            </div>
            <BarList items={topicItems} color="var(--c3)" ariaLabel="Participants by topic" />
          </article>
          <article className="viz-panel">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Events by timing</span>
              <span className="viz-panel__meta">weekday vs weekend</span>
            </div>
            <DonutChart
              ariaLabel="Events by timing"
              centerValue={int(totalEvents)}
              centerLabel="events"
              slices={timing.map((t) => ({
                label: t.value,
                value: t.events,
                color: t.value === "Weekend" ? "var(--c2)" : "var(--c1)",
              }))}
            />
          </article>
          <article className="viz-panel">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Events by mode</span>
              <span className="viz-panel__meta">offline vs online</span>
            </div>
            <DonutChart
              ariaLabel="Events by mode"
              centerValue={int(totalEvents)}
              centerLabel="events"
              slices={mode.map((m) => ({
                label: m.value,
                value: m.events,
                color: m.value === "Online" ? "var(--c4)" : "var(--c5)",
              }))}
            />
          </article>
          <article className="viz-panel viz-grid__span">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Participants by month — all years combined</span>
              <span className="viz-panel__meta">pooled across {data.years.length} calendar years</span>
            </div>
            <ColumnChart data={monthly} color="var(--c5)" ariaLabel="Participants by month across all years" />
          </article>
          <article className="viz-panel viz-grid__span">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Year × month heatmap</span>
              <span className="viz-panel__meta">participants per month · every year on file</span>
            </div>
            <Heatmap rows={heatRows} ariaLabel="Participants by year and month" />
          </article>
          <article className="viz-panel">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Avg participants by weekday</span>
              <span className="viz-panel__meta">pooled · events on each day</span>
            </div>
            <ColumnChart
              data={data.weekdays.map((w) => ({
                label: w.label,
                value: Math.round(w.avgAttendees),
                hint: `${w.events} events · ${int(w.attendees)} participants`,
              }))}
              color="var(--c1)"
              ariaLabel="Average participants per event by day of week"
            />
          </article>
          <article className="viz-panel">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Event size mix</span>
              <span className="viz-panel__meta">events by participant count</span>
            </div>
            <ColumnChart
              data={data.sizeDistribution.map((b) => ({
                label: b.label,
                value: b.events,
                hint: `${int(b.attendees)} participants`,
              }))}
              color="var(--c6)"
              ariaLabel="Number of events by participant size band"
            />
          </article>
          <article className="viz-panel viz-grid__span">
            <div className="viz-panel__head">
              <span className="viz-panel__title">Largest events on file</span>
              <span className="viz-panel__meta">top 8 by participant count</span>
            </div>
            <div className="year-table-wrap">
              <table className="year-table">
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Date</th>
                    <th scope="col">Type</th>
                    <th scope="col">Topic</th>
                    <th scope="col">Participants</th>
                  </tr>
                </thead>
                <tbody>
                  {topEvents.map((e, i) => (
                    <tr key={`${e.name}-${e.date}-${i}`}>
                      <td style={{ whiteSpace: "normal", minWidth: 180 }}>{e.name}</td>
                      <td>{dateShort(e.date)}</td>
                      <td>{e.eventType}</td>
                      <td>{e.topic}</td>
                      <td style={{ color: "var(--accent-text)" }}>{int(e.attendees)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function OpsTools({ data }: { data: DashboardData }) {
  const q = data.quality;
  const latestEvents = data.recentEvents;
  return (
    <section id="operations" className="band">
      <div className="shell">
        <SectionHead
          index="05"
          kicker="Operations & documentation"
          title="What to hand over, and what the sheet is missing."
          lede="A quality audit of the uploaded sheets plus ready exports for the documentation team and recent events for the operations team."
          meta={`${q.uploads} ${q.uploads === 1 ? "sheet" : "sheets"} on file`}
        />
        <div className="ops-grid">
          <div className="panel">
            <div className="panel__head">
              <span className="panel__title">Sheet quality audit</span>
              <span className="section__meta">{int(q.rows)} event rows</span>
            </div>
            <dl className="quality-list">
              <div>
                <dt>Registrations recorded</dt>
                <dd>{q.registrationsRecorded === 0 ? "Not in sheet" : `${int(q.registrationsRecorded)} rows`}</dd>
                <dd className="quality-list__note">{q.registrationsRecorded === 0 ? "show-up rate cannot be computed; none is shown" : "attendance rate available for those rows"}</dd>
              </div>
              <div>
                <dt>Blank domain → General</dt>
                <dd>{int(q.generalTopics)} events</dd>
                <dd className="quality-list__note">excluded from topic recommendations and topic trends</dd>
              </div>
              <div>
                <dt>Other event type</dt>
                <dd>{int(q.otherTypes)} events</dd>
                <dd className="quality-list__note">unmatched type names grouped as Other</dd>
              </div>
              <div>
                <dt>Zero-participant events</dt>
                <dd>{int(q.zeroParticipantEvents)} events</dd>
                <dd className="quality-list__note">kept in counts, pull averages down honestly</dd>
              </div>
              <div>
                <dt>Audience coverage</dt>
                <dd>{q.singleValueAudience ? `All "${q.singleValueAudience}"` : `${data.overview.distinctValues.audience} groups`}</dd>
                <dd className="quality-list__note">{q.singleValueAudience ? "audience column not present on the sheet" : "audience comparisons available"}</dd>
              </div>
              <div>
                <dt>Rows skipped at import</dt>
                <dd>{int(q.skippedRows)} rows</dd>
                <dd className="quality-list__note">listed in the import notes on the Data page</dd>
              </div>
            </dl>
            <div className="ops-actions">
              <Link href="/reports" className="btn btn--primary btn--small btn--pill">
                Open reports <IconArrowRight size={14} />
              </Link>
              <a href="/api/export?dataset=events" className="btn btn--ghost btn--small btn--pill">
                Export events CSV
              </a>
              <a href="/api/export?dataset=yearly" className="btn btn--ghost btn--small btn--pill">
                Export yearly CSV
              </a>
              <a href="/api/export?dataset=factors" className="btn btn--ghost btn--small btn--pill">
                Export factors CSV
              </a>
            </div>
          </div>
          <div className="panel">
            <div className="panel__head">
              <span className="panel__title">Latest events on file</span>
              <span className="section__meta">most recent 8 rows</span>
            </div>
            <div className="year-table-wrap" style={{ border: "none", borderRadius: 0 }}>
              <table className="year-table">
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Date</th>
                    <th scope="col">Type</th>
                    <th scope="col">Participants</th>
                  </tr>
                </thead>
                <tbody>
                  {latestEvents.map((e) => (
                    <tr key={e.id}>
                      <td style={{ whiteSpace: "normal", minWidth: 160 }}>{e.name}</td>
                      <td>{dateShort(e.date)}</td>
                      <td>{e.eventType}</td>
                      <td>{int(e.attendees)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ops-sources">
              <span className="section__meta">Source sheets</span>
              <ul>
                {data.uploads.map((u) => (
                  <li key={u.id}>
                    <b>{u.filename}</b>
                    <span>
                      {int(u.rowCount)} rows · {int(u.skippedCount)} skipped
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
