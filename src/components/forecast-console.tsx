"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DIMENSIONS, type DashboardData, type Dimension, type FactorStat, type ForecastInput, type ForecastResult } from "@/lib/types";
import { dateShort, int } from "@/lib/format";
import { IconAlert, IconArrowRight, IconRefresh } from "./icons";
import { GaugeGhost } from "./charts";

function mostCommon(stats: FactorStat[], fallback: string): string {
  return [...stats].sort((a, b) => b.events - a.events || a.value.localeCompare(b.value))[0]?.value ?? fallback;
}

function defaultsFor(data: DashboardData): ForecastInput {
  const f = data.factors;
  const eventType = f.eventType.find((s) => s.value === "Workshop")?.value ?? mostCommon(f.eventType, "Workshop");
  const specificTopics = f.topic.filter((s) => s.value !== "General");
  const topic =
    [...specificTopics].sort((a, b) => b.events - a.events || b.avgAttendees - a.avgAttendees)[0]?.value ??
    mostCommon(f.topic, "General");
  return {
    eventType,
    timing: f.timing[0]?.value ?? "Weekday",
    mode: mostCommon(f.mode, "Offline"),
    audience: mostCommon(f.audience, "General"),
    topic,
  };
}

function optionsFor(data: DashboardData, dim: Dimension, current: string): string[] {
  const values = data.factors[dim].map((s) => s.value);
  if (!values.includes(current)) values.unshift(current);
  return values;
}

function signedPct(v: number): string {
  if (Math.abs(v) < 0.005) return "±0%";
  return `${v > 0 ? "+" : "−"}${Math.abs(Math.round(v * 100))}%`;
}

function signedPeople(v: number): string {
  if (Math.abs(v) < 1) return "±0";
  return `${v > 0 ? "+" : "−"}${int(Math.abs(Math.round(v)))}`;
}

const FIELD_META: Record<Dimension, { label: string; hint: string }> = {
  eventType: { label: "Event type", hint: "Workshop, hackathon, talk…" },
  timing: { label: "Timing", hint: "Derived from the event date" },
  mode: { label: "Mode", hint: "Online, offline or hybrid" },
  audience: { label: "Audience", hint: "Who the event is for" },
  topic: { label: "Topic", hint: "Subject track" },
};

export default function ForecastConsole({ data }: { data: DashboardData }) {
  const defaults = defaultsFor(data);
  const [input, setInput] = useState<ForecastInput>(defaults);
  const [result, setResult] = useState<ForecastResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runId, setRunId] = useState(0);
  const reqRef = useRef(0);

  const run = useCallback(async (payload: ForecastInput) => {
    const id = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/forecast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "The forecast could not be computed.");
      if (id !== reqRef.current) return;
      setResult(json as ForecastResult);
      setRunId((n) => n + 1);
    } catch (e) {
      if (id !== reqRef.current) return;
      setError(e instanceof Error ? e.message : "The forecast could not be computed.");
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (data.hasData) void run(defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update<K extends keyof ForecastInput>(key: K, value: ForecastInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    void run(input);
  }

  function onReset() {
    const next = defaultsFor(data);
    setInput(next);
    void run(next);
  }

  const factorKeys: Dimension[] = DIMENSIONS.map((d) => d.key);
  const maxAbs = result ? Math.max(0.4, ...result.breakdown.map((b) => Math.abs(b.effectPct + b.momentumPct))) : 0.4;
  const axisMax = result ? Math.max(result.high, result.predicted, Math.round(result.baseAvg), 1) * 1.1 : 1;

  return (
    <div className="planner">
      <form className="panel" onSubmit={onSubmit} noValidate aria-label="Forecast inputs">
        <div className="panel__head">
          <span className="panel__title">Planner inputs</span>
          <span className="section__meta">5 factors from your sheets</span>
        </div>
        <div className="form-grid">
          {factorKeys.map((key) => {
            const meta = FIELD_META[key];
            const id = `fc-${key}`;
            return (
              <div className="field" key={key}>
                <label htmlFor={id}>{meta.label}</label>
                <select id={id} className="select" value={input[key]} onChange={(e) => update(key, e.target.value)}>
                  {optionsFor(data, key, input[key]).map((v) => {
                    const stat = data.factors[key].find((s) => s.value === v);
                    return (
                      <option key={v} value={v}>
                        {v}
                        {stat ? ` · ${stat.events} event${stat.events === 1 ? "" : "s"}` : " · no history"}
                      </option>
                    );
                  })}
                </select>
              </div>
            );
          })}
          <div className="field field--wide">
            <span className="form-hint">
              The model predicts participants per event from the events on file — no registration input is needed. The
              uploaded sheets record participants only, so the planner never invents a sign-up conversion rate.
            </span>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={loading || !data.hasData}>
              {loading ? "Computing…" : "Run forecast"}
              {!loading ? <IconArrowRight size={15} /> : null}
            </button>
            <button type="button" className="btn btn--ghost" onClick={onReset} disabled={loading}>
              <IconRefresh size={15} />
              Reset to best defaults
            </button>
          </div>
        </div>
      </form>

      <div className="panel result" aria-live="polite" aria-busy={loading}>
        <div className="panel__head">
          <span className="panel__title">Forecast output</span>
          {result && !loading ? (
            <span className="section__meta">
              {result.input.eventType} · {result.input.timing} · {result.input.mode} · {result.input.audience} · {result.input.topic}
            </span>
          ) : (
            <span className="section__meta">Ready when you are</span>
          )}
        </div>

        {loading ? (
          <div className="result-loading" aria-label="Computing forecast">
            <div className="skeleton" style={{ height: 14, width: "34%" }} />
            <div className="skeleton" style={{ height: 64, width: "52%" }} />
            <div className="skeleton" style={{ height: 22, width: "100%" }} />
            <div className="skeleton" style={{ height: 12, width: "80%" }} />
            <div className="skeleton" style={{ height: 12, width: "68%" }} />
            <div className="skeleton" style={{ height: 12, width: "74%" }} />
          </div>
        ) : error ? (
          <div className="result__body">
            <div className="form-error" role="alert">
              <IconAlert size={16} />
              <span>{error}</span>
            </div>
            <div>
              <button type="button" className="btn btn--ghost" onClick={() => void run(input)}>
                <IconRefresh size={15} />
                Retry forecast
              </button>
            </div>
          </div>
        ) : result ? (
          <div className="result__body rise" key={runId}>
            <div className="result__top">
              <div className="result__figure">
                <span className="result__figure-label">Predicted participants per event</span>
                <div className="result__rate">
                  {int(result.predicted)}
                  <small>participants</small>
                </div>
              </div>
              <div className="result__attendees">
                <strong>
                  range {int(result.low)}–{int(result.high)} participants
                </strong>
                <span>
                  from {result.matchedEventsTotal} matching past event{result.matchedEventsTotal === 1 ? "" : "s"} · overall
                  age-weighted average {int(Math.round(result.baseAvg))}
                </span>
              </div>
            </div>

            <div className="range-bar" aria-label={`Likely range ${result.low} to ${result.high} participants, overall average ${Math.round(result.baseAvg)}`}>
              <div className="range-bar__track">
                <div
                  className="range-bar__band"
                  style={{
                    left: `${Math.min(100, (result.low / axisMax) * 100)}%`,
                    width: `${Math.max(1, ((result.high - result.low) / axisMax) * 100)}%`,
                  }}
                />
                <div className="range-bar__base" style={{ left: `${Math.min(100, (result.baseAvg / axisMax) * 100)}%` }} title={`Overall average ${int(Math.round(result.baseAvg))}`} />
                <div className="range-bar__pin" style={{ left: `calc(${Math.min(100, (result.predicted / axisMax) * 100)}% - 1px)` }} title={`Predicted ${int(result.predicted)}`} />
              </div>
              <div className="range-bar__labels">
                <span>LOW {int(result.low)}</span>
                <b>
                  LIKELY {int(result.predicted)} · BASE {int(Math.round(result.baseAvg))}
                </b>
                <span>HIGH {int(result.high)}</span>
              </div>
            </div>

            <div>
              <div className="panel__head" style={{ padding: "0 0 10px", borderBottom: "none" }}>
                <span className="panel__title">Factor contribution</span>
                <span style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span className={`chip ${result.confidence === "high" ? "chip--up" : result.confidence === "medium" ? "chip--accent" : "chip--down"}`}>
                    {result.confidence} confidence
                  </span>
                  <span className="section__meta">support {Math.round(result.coverage * 100)}%</span>
                </span>
              </div>
              <div className="breakdown">
                {result.breakdown.map((b) => {
                  const total = b.effectPct + b.momentumPct;
                  const supported = b.supported;
                  const width = supported ? Math.min(50, (Math.abs(total) / maxAbs) * 50) : 0;
                  const positive = total >= 0;
                  return (
                    <div className="breakdown__row" key={b.dimension}>
                      <span className="breakdown__label">
                        {b.label}
                        <small>
                          {b.level} · {supported ? `avg ${int(Math.round(b.levelAvg ?? 0))} participants · n=${b.matchedEvents}` : "no history"}
                          {supported && Math.abs(b.momentumPct) >= 0.02 ? ` · trend ${signedPct(b.momentumPct)}` : ""}
                        </small>
                      </span>
                      <span className="breakdown__viz" title={`Effect ${signedPct(b.effectPct)}${Math.abs(b.momentumPct) >= 0.02 ? `, momentum ${signedPct(b.momentumPct)}` : ""}`}>
                        <span className="breakdown__axis" />
                        {supported && Math.abs(total) >= 0.005 ? (
                          <span
                            className={`breakdown__bar ${positive ? "breakdown__bar--pos" : "breakdown__bar--neg"}`}
                            style={{ width: `${Math.max(1.5, width)}%`, ...(positive ? {} : { left: `${50 - Math.max(1.5, width)}%` }) }}
                          />
                        ) : null}
                      </span>
                      <span className={`breakdown__value${!supported || Math.abs(total) < 0.005 ? " is-zero" : ""}`}>
                        {supported ? (Math.abs(total) < 0.005 ? "±0%" : signedPct(total)) : "—"}
                      </span>
                    </div>
                  );
                })}
                <div className="breakdown__summary">
                  <span>
                    BASE <b>{int(Math.round(result.baseAvg))}</b> → NET{" "}
                    <b>{signedPeople(result.predicted - result.baseAvg)} participants</b>
                  </span>
                  <span>
                    PREDICTED <b>{int(result.predicted)}</b>
                  </span>
                </div>
              </div>
            </div>

            {result.missingLevels.length > 0 ? (
              <div className="form-hint" style={{ color: "var(--accent)", display: "flex", gap: 8, maxWidth: "none" }}>
                <IconAlert size={15} />
                <span>
                  No history yet for {result.missingLevels.join("; ")}. Those factors contribute nothing and lower the
                  confidence score.
                </span>
              </div>
            ) : null}

            {result.similar.length > 0 ? (
              <div>
                <div className="panel__head" style={{ padding: "0 0 10px", borderBottom: "none" }}>
                  <span className="panel__title">Nearest past events</span>
                  <span className="section__meta">matched on shared factors</span>
                </div>
                <div className="similar__wrap">
                  <table className="similar">
                    <thead>
                      <tr>
                        <th scope="col">Event</th>
                        <th scope="col">Date</th>
                        <th scope="col">Match</th>
                        <th scope="col">Participants</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.similar.map((e, i) => (
                        <tr key={`${e.name}-${e.date}-${i}`}>
                          <td title={e.name}>{e.name}</td>
                          <td className="num" style={{ color: "var(--muted)" }}>
                            {dateShort(e.date)}
                          </td>
                          <td className="num">{Math.round(e.matchScore * 100)}%</td>
                          <td className="num" style={{ color: "var(--accent)" }}>
                            {int(e.attendees)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <p style={{ color: "var(--faint)", fontSize: "var(--t-2xs)", fontFamily: "var(--font-mono)", lineHeight: 1.6 }}>
              MODEL · age-weighted participants per event (1-year half-life) + shrunk multiplicative factor effects +
              damped momentum on type and topic. Range comes from the spread of past event sizes and widens when the
              combination has thin history. No registration data is used.
            </p>
          </div>
        ) : (
          <div className="result-placeholder">
            <GaugeGhost />
            <h3>No forecast yet</h3>
            <p>
              Pick the five factors for your next event and press <strong>Run forecast</strong>. The deck returns
              expected participants per event, a likely headcount range and the contribution of each factor from your
              own sheets.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
