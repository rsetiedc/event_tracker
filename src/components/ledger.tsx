"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dimension, EventRecord, FactorStat } from "@/lib/types";
import { dateShort, int, pct } from "@/lib/format";
import { EmptyBlock, ErrorBlock, LoadingDeck } from "./states";
import { IconAlert, IconSearch, IconTrash } from "./icons";

type LedgerEvent = EventRecord & { rate: number | null };

const SELECT_FIELDS: { key: "year" | "eventType" | "timing" | "mode" | "audience" | "topic"; label: string }[] = [
  { key: "year", label: "Year" },
  { key: "eventType", label: "Event type" },
  { key: "timing", label: "Timing" },
  { key: "mode", label: "Mode" },
  { key: "audience", label: "Audience" },
  { key: "topic", label: "Topic" },
];

export default function Ledger({
  factors,
  hasData,
  years = [],
}: {
  factors: Record<Dimension, FactorStat[]>;
  hasData: boolean;
  years?: string[];
}) {
  const [events, setEvents] = useState<LedgerEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [hasRegistrations, setHasRegistrations] = useState(false);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      const map: Record<string, string> = {
        year: "year",
        eventType: "type",
        timing: "timing",
        mode: "mode",
        audience: "audience",
        topic: "topic",
      };
      for (const [k, v] of Object.entries(filters)) {
        if (v && map[k]) params.set(map[k], v);
      }
      const res = await fetch(`/api/events?${params.toString()}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not load events.");
      if (id !== reqRef.current) return;
      setEvents(json.events ?? []);
      setTotal(json.total ?? 0);
      setHasRegistrations(Boolean(json.hasRegistrations));
    } catch (e) {
      if (id !== reqRef.current) return;
      setError(e instanceof Error ? e.message : "Could not load events.");
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  }, [q, filters]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(t);
  }, [load]);

  const optionValues: Record<string, string[]> = {
    year: years,
    eventType: factors.eventType.map((f) => f.value),
    timing: factors.timing.map((f) => f.value),
    mode: factors.mode.map((f) => f.value),
    audience: factors.audience.map((f) => f.value),
    topic: factors.topic.map((f) => f.value),
  };

  const activeCount = Object.values(filters).filter(Boolean).length + (q.trim() ? 1 : 0);
  const yearParam = filters.year ? `&year=${encodeURIComponent(filters.year)}` : "";

  function clearAll() {
    setQ("");
    setFilters({});
  }

  if (!hasData) {
    return (
      <EmptyBlock
        title="The ledger is empty"
        body="No event rows are stored yet. Upload a yearly event sheet on the Data page and every row will appear here for filtering."
      />
    );
  }

  return (
    <div className="ledger">
      <div className="ledger__bar">
        <label className="search">
          <span className="field__label">Search events</span>
          <IconSearch size={16} />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search event, topic, type, mode or date…"
            aria-label="Search events"
          />
          {q ? (
            <button type="button" className="search__clear" onClick={() => setQ("")} aria-label="Clear search">
              ×
            </button>
          ) : null}
        </label>
        <div className="ledger__filters">
          {SELECT_FIELDS.map((f) => (
            <label key={f.key} className="field field--inline">
              <span>{f.label}</span>
              <select
                className="select"
                value={filters[f.key] ?? ""}
                onChange={(e) => setFilters((prev) => ({ ...prev, [f.key]: e.target.value }))}
              >
                <option value="">All</option>
                {optionValues[f.key].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="ledger__actions">
          <a href={`/api/export?dataset=events${yearParam}`} className="btn btn--ghost btn--small btn--pill">
            Export CSV
          </a>
          {activeCount > 0 ? (
            <button type="button" className="btn btn--ghost btn--small btn--pill" onClick={clearAll}>
              Clear {activeCount}
            </button>
          ) : null}
        </div>
      </div>

      <div className="ledger__count">
        Showing <strong className="num">{int(events.length)}</strong> of <strong className="num">{int(total)}</strong> events
        {filters.year ? ` in ${filters.year}` : ""}
        {loading ? " · updating…" : ""}
      </div>

      {error ? (
        <ErrorBlock title="The ledger could not load" body={error} retryHref="/ledger" />
      ) : loading && events.length === 0 ? (
        <LoadingDeck />
      ) : events.length === 0 ? (
        <EmptyBlock
          title="No events match these filters"
          body="Try a broader search or clear a filter. The ledger only lists rows stored from your uploaded sheets."
          action={
            <button type="button" className="btn btn--ghost btn--pill" onClick={clearAll}>
              <IconTrash size={14} />
              Clear all filters
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="ledger__table">
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col">Date</th>
                <th scope="col">Type</th>
                <th scope="col">Timing</th>
                <th scope="col">Mode</th>
                <th scope="col">Audience</th>
                <th scope="col">Topic</th>
                {hasRegistrations ? <th scope="col">Registrations</th> : null}
                <th scope="col">Participants</th>
                {hasRegistrations ? <th scope="col">Show-up</th> : null}
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td>
                    <span className="ledger__name">{e.name}</span>
                  </td>
                  <td>
                    <span className="ledger__date">{dateShort(e.date)}</span>
                  </td>
                  <td>
                    <span className={`tag tag--${e.eventType.toLowerCase().replace(/[^a-z]+/g, "-")}`}>{e.eventType}</span>
                  </td>
                  <td>{e.timing}</td>
                  <td>{e.mode}</td>
                  <td>{e.audience}</td>
                  <td>{e.topic}</td>
                  {hasRegistrations ? <td>{e.registrations != null ? int(e.registrations) : "—"}</td> : null}
                  <td>
                    <span className="num-strong">{int(e.attendees)}</span>
                  </td>
                  {hasRegistrations ? <td>{e.rate != null ? pct(e.rate, 0) : "—"}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p style={{ color: "var(--faint)", fontSize: "var(--t-xs)", lineHeight: 1.6, marginTop: "var(--s4)" }}>
        {hasRegistrations
          ? "Show-up is participants ÷ registrations for rows where the sheet records registrations."
          : "The uploaded sheets record participants only, so there is no show-up rate column — every figure here is the participant count from the sheet."}
      </p>
      {error ? (
        <p style={{ color: "var(--accent)", display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
          <IconAlert size={14} /> {error}
        </p>
      ) : null}
    </div>
  );
}
