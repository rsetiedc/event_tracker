import type { YearlyPoint } from "@/lib/types";
import { int } from "@/lib/format";

export function YearlyChart({ points }: { points: YearlyPoint[] }) {
  const W = 560;
  const H = 196;
  const PL = 44;
  const PR = 14;
  const PT = 16;
  const PB = 28;
  const innerW = W - PL - PR;
  const innerH = H - PT - PB;

  const avgs = points.map((p) => p.avgAttendees);
  const rawMin = Math.min(...avgs);
  const rawMax = Math.max(...avgs);
  const pad = Math.max(5, (rawMax - rawMin) * 0.12);
  const yMin = Math.max(0, Math.floor((rawMin - pad) / 10) * 10);
  const yMax = Math.max(yMin + 10, Math.ceil((rawMax + pad) / 10) * 10);
  const span = yMax - yMin;
  const bottom = PT + innerH;

  const xAt = (i: number) => PL + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const yAt = (v: number) => PT + innerH * (1 - (v - yMin) / span);

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p.avgAttendees).toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${xAt(points.length - 1).toFixed(1)},${bottom} L${xAt(0).toFixed(1)},${bottom} Z`;
  const mid = Math.round((yMin + yMax) / 2);
  const ticks = [yMin, mid, yMax].filter((v, i, a) => a.indexOf(v) === i);
  const labelEvery = Math.max(1, Math.ceil(points.length / 5));
  const last = points.length - 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Average participants per event by year from ${points[0].label} to ${points[last].label}`}>
      <defs>
        <linearGradient id="rateArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={PL} x2={W - PR} y1={yAt(t)} y2={yAt(t)} stroke="var(--grid-line)" strokeWidth="1" strokeDasharray={t === yMin ? undefined : "2 4"} />
          <text x={PL - 8} y={yAt(t) + 3.5} textAnchor="end" fontFamily="var(--font-mono)" fontSize="12" fill="var(--muted)">
            {int(t)}
          </text>
        </g>
      ))}

      <path d={areaPath} fill="url(#rateArea)" />
      <path
        d={linePath}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        pathLength={1}
        className="chart-draw"
      />

      {points.map((p, i) => {
        const showLabel = i === 0 || i === last || (i % labelEvery === 0 && i < last - 1);
        const isLast = i === last;
        return (
          <g key={p.year}>
            {showLabel ? (
              <text x={xAt(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"} fontFamily="var(--font-mono)" fontSize="12" fill={isLast ? "var(--heading)" : "var(--muted)"}>
                {p.label}
              </text>
            ) : null}
            {isLast ? <circle cx={xAt(i)} cy={yAt(p.avgAttendees)} r="8" fill="var(--accent)" opacity="0.18" /> : null}
            <circle
              cx={xAt(i)}
              cy={yAt(p.avgAttendees)}
              r={isLast ? 4 : 2.6}
              fill={isLast ? "var(--accent)" : "var(--surface)"}
              stroke={isLast ? "var(--surface)" : "var(--accent)"}
              strokeWidth={isLast ? 2 : 1.5}
            >
              <title>{`${p.label}: ${int(Math.round(p.avgAttendees))} avg participants/event · ${p.events} events · ${int(p.attendees)} participants total`}</title>
            </circle>
          </g>
        );
      })}
    </svg>
  );
}

export function Sparkline({ points }: { points: YearlyPoint[] }) {
  const W = 440;
  const H = 72;
  const P = 8;
  const avgs = points.map((p) => p.avgAttendees);
  const min = Math.min(...avgs);
  const max = Math.max(...avgs);
  const span = Math.max(4, max - min);
  const xAt = (i: number) => P + (points.length <= 1 ? (W - 2 * P) / 2 : (i / (points.length - 1)) * (W - 2 * P));
  const yAt = (v: number) => P + (H - 2 * P) * (1 - (v - min) / span);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p.avgAttendees).toFixed(1)}`).join(" ");
  const area = `${d} L${xAt(points.length - 1).toFixed(1)},${H - P} L${xAt(0).toFixed(1)},${H - P} Z`;
  const lastIdx = points.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="console__chart" role="img" aria-label={`Average participants per event across ${points.length} years`}>
      <defs>
        <linearGradient id="sparkArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={P} x2={W - P} y1={P + (H - 2 * P) * f} y2={P + (H - 2 * P) * f} stroke="var(--grid-line)" strokeWidth="1" />
      ))}
      <path d={area} fill="url(#sparkArea)" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="chart-draw" />
      <line x1={xAt(lastIdx)} x2={xAt(lastIdx)} y1={P} y2={H - P} stroke="var(--accent)" strokeOpacity="0.35" strokeDasharray="2 3" />
      <circle cx={xAt(lastIdx)} cy={yAt(avgs[lastIdx])} r="3.5" fill="var(--accent)" />
    </svg>
  );
}

export function GaugeGhost() {
  return (
    <svg viewBox="0 0 320 112" className="gauge-ghost" aria-hidden="true">
      <line x1="12" y1="86" x2="308" y2="86" stroke="var(--hairline)" strokeWidth="1" />
      {[0, 1, 2, 3, 4].map((t) => (
        <line key={t} x1={12 + t * 74} x2={12 + t * 74} y1="80" y2="92" stroke="var(--hairline)" strokeWidth="1" />
      ))}
      <rect x="150" y="74" width="72" height="24" fill="var(--accent)" fillOpacity="0.14" stroke="var(--accent)" strokeOpacity="0.5" strokeDasharray="3 3" strokeWidth="1" />
      <line x1="186" x2="186" y1="62" y2="86" stroke="var(--accent)" strokeWidth="2" />
      <path d="M12 60 C 80 20, 220 20, 296 54" fill="none" stroke="var(--grid-line)" strokeWidth="1" strokeDasharray="2 5" />
      <path d="M12 70 C 90 44, 210 40, 308 70" fill="none" stroke="var(--grid-line)" strokeWidth="1" />
    </svg>
  );
}

export interface HeatmapRow {
  year: string;
  cells: { month: number; events: number; attendees: number }[];
}

export function Heatmap({ rows, ariaLabel }: { rows: HeatmapRow[]; ariaLabel: string }) {
  const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const W = 560;
  const LABEL_W = 44;
  const CW = (W - LABEL_W) / 12;
  const CH = 26;
  const HEAD = 18;
  const H = HEAD + rows.length * CH + 4;
  const max = Math.max(1, ...rows.flatMap((r) => r.cells.map((c) => c.attendees)));
  return (
    <div className="viz">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="viz__svg">
        {MONTHS.map((m, i) => (
          <text key={i} x={LABEL_W + i * CW + CW / 2} y={12} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="var(--muted)">
            {m}
          </text>
        ))}
        {rows.map((row, ri) => (
          <g key={row.year}>
            <text x={LABEL_W - 8} y={HEAD + ri * CH + CH / 2 + 3.5} textAnchor="end" fontFamily="var(--font-mono)" fontSize="11" fill="var(--muted)">
              {row.year}
            </text>
            {row.cells.map((c) => {
              const x = LABEL_W + (c.month - 1) * CW + 1.5;
              const y = HEAD + ri * CH + 1.5;
              const ratio = c.attendees > 0 ? Math.sqrt(c.attendees / max) : 0;
              const opacity = c.attendees > 0 ? 0.16 + ratio * 0.74 : 1;
              return (
                <g key={c.month}>
                  <rect
                    x={x}
                    y={y}
                    width={CW - 3}
                    height={CH - 3}
                    rx="3"
                    fill={c.attendees > 0 ? "var(--accent)" : "var(--surface-3)"}
                    fillOpacity={opacity}
                  >
                    <title>{`${row.year} ${MONTHS[c.month - 1]}: ${c.events} events · ${int(c.attendees)} participants`}</title>
                  </rect>
                  {c.events > 0 ? (
                    <text
                      x={x + (CW - 3) / 2}
                      y={y + (CH - 3) / 2 + 3.5}
                      textAnchor="middle"
                      fontFamily="var(--font-mono)"
                      fontSize="9"
                      fill={ratio > 0.55 ? "var(--surface)" : "var(--heading)"}
                    >
                      {c.events}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <p className="viz__note">Cell colour = participants that month (darker is more); number = events held.</p>
    </div>
  );
}


export interface ColumnDatum {
  label: string;
  value: number;
  hint?: string;
}

export function ColumnChart({
  data,
  color = "var(--c1)",
  format = (n: number) => n.toLocaleString("en-US"),
  height = 190,
  ariaLabel,
}: {
  data: ColumnDatum[];
  color?: string;
  format?: (n: number) => string;
  height?: number;
  ariaLabel: string;
}) {
  const W = 560;
  const PX = 10;
  const PT = 20;
  const PB = 26;
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = (W - PX * 2) / Math.max(1, data.length);
  const bw = Math.min(46, step * 0.62);
  const plotH = height - PT - PB;
  return (
    <div className="viz">
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel} className="viz__svg">
        <line x1={PX} y1={PT + plotH} x2={W - PX} y2={PT + plotH} stroke="var(--border)" strokeWidth="1" />
        {data.map((d, i) => {
          const h = max > 0 ? (d.value / max) * plotH : 0;
          const x = PX + i * step + (step - bw) / 2;
          const y = PT + plotH - h;
          return (
            <g key={d.label}>
              <title>{`${d.label}: ${format(d.value)}${d.hint ? ` — ${d.hint}` : ""}`}</title>
              <rect x={x} y={y} width={bw} height={Math.max(1, h)} rx="3" fill={color} opacity={d.value > 0 ? 0.92 : 0.25} />
              {d.value > 0 ? (
                <text x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize="10" fill="var(--muted)" fontFamily="var(--font-mono)">
                  {format(d.value)}
                </text>
              ) : null}
              <text
                x={PX + i * step + step / 2}
                y={height - 8}
                textAnchor="middle"
                fontSize="10"
                fill="var(--muted)"
                fontFamily="var(--font-mono)"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  slices,
  centerValue,
  centerLabel,
  ariaLabel,
}: {
  slices: DonutSlice[];
  centerValue: string;
  centerLabel: string;
  ariaLabel: string;
}) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const visible = slices.filter((s) => s.value > 0);
  return (
    <div className="donut">
      <div className="donut__ring">
        <svg viewBox="0 0 120 120" role="img" aria-label={ariaLabel} className="donut__svg">
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="16" />
          {visible.map((s) => {
            const len = total > 0 ? (s.value / total) * C : 0;
            const dash = `${Math.max(0, len - 1.5)} ${C - Math.max(0, len - 1.5)}`;
            const el = (
              <circle
                key={s.label}
                cx="60"
                cy="60"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth="16"
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              >
                <title>{`${s.label}: ${s.value} of ${total}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="donut__center">
          <strong>{centerValue}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>
      <ul className="legend">
        {slices.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
            <em>
              {s.value}
              {total > 0 ? ` · ${Math.round((s.value / total) * 100)}%` : ""}
            </em>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarDatum {
  label: string;
  value: number;
  sub?: string;
}

export function BarList({
  items,
  color = "var(--c1)",
  limit = 8,
  format = (n: number) => n.toLocaleString("en-US"),
  ariaLabel,
}: {
  items: BarDatum[];
  color?: string;
  limit?: number;
  format?: (n: number) => string;
  ariaLabel: string;
}) {
  const top = items.slice(0, limit);
  const max = Math.max(1, ...top.map((i) => i.value));
  return (
    <ul className="bar-list" aria-label={ariaLabel}>
      {top.map((it) => (
        <li key={it.label} className="bar-list__row">
          <div className="bar-list__head">
            <span className="bar-list__label">{it.label}</span>
            <span className="bar-list__value">
              {format(it.value)}
              {it.sub ? <em> {it.sub}</em> : null}
            </span>
          </div>
          <div className="bar-list__track">
            <div className="bar-list__fill" style={{ width: `${Math.max(2, (it.value / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
