"use client";

import { useRef, useState } from "react";
import { DIMENSIONS, type DashboardData, type Dimension, type FactorStat } from "@/lib/types";
import { int } from "@/lib/format";

function signedPct(v: number): string {
  const r = Math.round(v * 100);
  if (r === 0) return "±0%";
  return `${r > 0 ? "+" : "−"}${Math.abs(r)}%`;
}

function buildInsight(stats: FactorStat[], dimLabel: string): string {
  const solid = stats.filter((s) => s.events >= 3);
  const pool = solid.length >= 2 ? solid : stats;
  if (pool.length === 0) return `No ${dimLabel.toLowerCase()} records on file yet.`;
  const top = pool[0];
  const bottom = pool[pool.length - 1];
  const weight = (s: FactorStat) => Math.abs(s.deltaPct ?? 0) * Math.sqrt(Math.min(s.recentEvents, 8));
  const mover = stats
    .filter((s) => s.trend !== "steady" && s.deltaPct != null && s.recentEvents + s.baselineEvents >= 4)
    .sort((a, b) => weight(b) - weight(a))[0];

  let text = `${top.value} averages ${int(Math.round(top.avgAttendees))} participants per event across ${top.events} events`;
  if (bottom.value !== top.value && bottom.events >= 2 && top.avgAttendees - bottom.avgAttendees >= 5) {
    text += `, ahead of ${bottom.value} at ${int(Math.round(bottom.avgAttendees))}`;
  }
  text += ".";
  if (stats.length === 1) {
    text += ` Every event is recorded as ${top.value}, so this factor carries no comparison signal until the sheet records more than one ${dimLabel.toLowerCase()}.`;
  } else if (mover && mover.deltaPct != null) {
    text += ` The sharpest move is ${mover.value} (${mover.trend}), ${signedPct(mover.deltaPct)} average participants per event in the latest year against its earlier baseline (${mover.recentEvents + mover.baselineEvents} events).`;
  } else {
    text += ` No value in ${dimLabel.toLowerCase()} clears the ±20% and ±5 participants trend threshold yet.`;
  }
  return text;
}

export default function FactorExplorer({ data }: { data: DashboardData }) {
  const [active, setActive] = useState<Dimension>("eventType");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const stats = data.factors[active];
  const dimension = DIMENSIONS.find((d) => d.key === active)!;
  const insight = buildInsight(stats, dimension.label);
  const maxAvg = Math.max(1, ...stats.map((s) => s.avgAttendees));

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (index + (e.key === "ArrowRight" ? 1 : -1) + DIMENSIONS.length) % DIMENSIONS.length;
    setActive(DIMENSIONS[next].key);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="explorer">
      <div style={{ display: "grid", gap: "var(--s5)" }}>
        <div className="tabs" role="tablist" aria-label="Factor dimension">
          {DIMENSIONS.map((d, i) => (
            <button
              key={d.key}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${d.key}`}
              aria-selected={active === d.key}
              aria-controls={`panel-${d.key}`}
              tabIndex={active === d.key ? 0 : -1}
              className="tab"
              onClick={() => setActive(d.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {d.label}
              <span className="tab__count">{data.factors[d.key].length}</span>
            </button>
          ))}
        </div>

        <div className="insight" role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`}>
          <span className="insight__label">Reading · {dimension.label}</span>
          <p>{insight}</p>
        </div>

        <div style={{ display: "grid", gap: "var(--s2)", color: "var(--faint)", fontSize: "var(--t-xs)", lineHeight: 1.6 }}>
          <p>
            Each bar is average participants per event for that value; the tick on the bar is its median (half of events
            sit below it, so one giant event cannot hide a small typical room). Bar length is relative to the largest
            average in this tab.
          </p>
          <p>
            Latest year: calendar year ending {data.referenceDate ?? "—"}. Baseline: every earlier year on file. Trend
            needs at least 2 events on each side and a move of ±20% and ±5 participants per event.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <span className="panel__title">{dimension.label} · ranked by average participants per event</span>
          <span className="section__meta">{stats.length} values · bar = average · tick = median</span>
        </div>
        <div className="panel__body">
          {stats.length === 0 ? (
            <p className="section__lede">No events in this cut yet.</p>
          ) : (
            <div className="factor-list">
              {stats.map((s, i) => {
                const barPct = Math.max(3, Math.min(100, (s.avgAttendees / maxAvg) * 100));
                const medPct = Math.max(0, Math.min(100, (s.medianAttendees / maxAvg) * 100));
                return (
                  <div className="factor-row" key={s.value}>
                    <div className="factor-row__name">
                      <div className="factor-row__value">{s.value}</div>
                      <div className="factor-row__sub">
                        {s.events} event{s.events === 1 ? "" : "s"} · {int(s.attendees)} participants ·{" "}
                        {Math.round(s.share * 100)}% of participants
                      </div>
                    </div>
                    <div
                      className="factor-row__track"
                      role="img"
                      aria-label={`${s.value}: ${int(Math.round(s.avgAttendees))} average participants per event, median ${int(Math.round(s.medianAttendees))}, across ${s.events} events`}
                    >
                      <div
                        className={`factor-row__fill${i === 0 ? " factor-row__fill--top" : ""}`}
                        style={{ width: `${barPct}%` }}
                      />
                      <div
                        className="factor-row__mid"
                        style={{ left: `${medPct}%` }}
                        data-label={`med ${int(Math.round(s.medianAttendees))}`}
                      />
                    </div>
                    <div className="factor-row__rate">
                      <span>
                        {int(Math.round(s.avgAttendees))}
                        <small style={{ fontFamily: "var(--font-mono)", fontSize: "var(--t-2xs)", color: "var(--faint)" }}>
                          {" "}
                          avg
                        </small>
                      </span>
                      <small className={`is-${s.trend}`}>
                        {s.deltaPct != null && s.trend !== "steady"
                          ? `${s.trend === "emerging" ? "new " : ""}${signedPct(s.deltaPct)} · n=${s.recentEvents}`
                          : `n=${s.events}`}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
