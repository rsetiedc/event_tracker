import {
  DIMENSIONS,
  type DashboardData,
  type DataQuality,
  type Dimension,
  type EventRecord,
  type FactorStat,
  type ForecastBreakdown,
  type ForecastInput,
  type ForecastResult,
  type MonthStat,
  type NameCount,
  type Recommendation,
  type TrendFlag,
  type TrendStatus,
  type UploadRecord,
  type WeekdayStat,
  type YearDetail,
  type YearlyPoint,
} from "./types";

const TREND_REL = 0.2;
const TREND_ABS = 5;
const MIN_TREND_EVENTS = 2;

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type EventLike = Pick<
  EventRecord,
  "name" | "date" | "eventType" | "timing" | "mode" | "audience" | "topic" | "registrations" | "attendees"
>;

export function rateOf(e: Pick<EventRecord, "attendees" | "registrations">): number | null {
  if (e.registrations == null || e.registrations <= 0) return null;
  return e.attendees / e.registrations;
}

function yearOf(date: string): string {
  return /^\d{4}/.test(date) ? date.slice(0, 4) : "";
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function dimensionValue(e: EventLike, dim: Dimension): string {
  switch (dim) {
    case "eventType":
      return e.eventType;
    case "timing":
      return e.timing;
    case "mode":
      return e.mode;
    case "audience":
      return e.audience;
    case "topic":
      return e.topic;
  }
}

function confidenceFor(n: number): "high" | "medium" | "low" {
  if (n >= 10) return "high";
  if (n >= 5) return "medium";
  return "low";
}

function extent(events: EventLike[]): { from: string | null; to: string | null } {
  if (events.length === 0) return { from: null, to: null };
  const dates = events.map((e) => e.date).sort();
  return { from: dates[0], to: dates[dates.length - 1] };
}

interface TrendCalc {
  recentAvg: number | null;
  baselineAvg: number | null;
  recentEvents: number;
  baselineEvents: number;
  deltaAvg: number | null;
  deltaPct: number | null;
  trend: TrendStatus;
}

function trendFor(recent: EventLike[], baseline: EventLike[], baselineAll: EventLike[]): TrendCalc {
  const recentEvents = recent.length;
  const baselineEvents = baseline.length;
  const recentAvg = recentEvents > 0 ? mean(recent.map((e) => e.attendees)) : null;
  const baselineAvg = baselineEvents > 0 ? mean(baseline.map((e) => e.attendees)) : null;

  const steady = (ra: number | null, ba: number | null): TrendCalc => {
    const deltaAvg = ra != null && ba != null ? ra - ba : null;
    const deltaPct = deltaAvg != null && ba != null && ba > 0 ? deltaAvg / ba : null;
    return { recentAvg: ra, baselineAvg: ba, recentEvents, baselineEvents, deltaAvg, deltaPct, trend: "steady" };
  };

  if (recentEvents >= MIN_TREND_EVENTS && baselineEvents >= MIN_TREND_EVENTS && recentAvg != null && baselineAvg != null) {
    const deltaAvg = recentAvg - baselineAvg;
    const deltaPct = baselineAvg > 0 ? deltaAvg / baselineAvg : null;
    let trend: TrendStatus = "steady";
    if (deltaPct != null && Math.abs(deltaPct) >= TREND_REL && Math.abs(deltaAvg) >= TREND_ABS) {
      trend = deltaAvg > 0 ? "rising" : "falling";
    }
    return { recentAvg, baselineAvg, recentEvents, baselineEvents, deltaAvg, deltaPct, trend };
  }

  // A value that only shows up in the latest year is compared with the earlier years' overall average.
  if (recentEvents >= MIN_TREND_EVENTS && baselineEvents === 0 && recentAvg != null) {
    const poolAvg = baselineAll.length > 0 ? mean(baselineAll.map((e) => e.attendees)) : null;
    if (poolAvg != null && poolAvg > 0) {
      const deltaAvg = recentAvg - poolAvg;
      const deltaPct = deltaAvg / poolAvg;
      const emerging = deltaAvg > 0 && Math.abs(deltaPct) >= TREND_REL && Math.abs(deltaAvg) >= TREND_ABS;
      return {
        recentAvg,
        baselineAvg: poolAvg,
        recentEvents,
        baselineEvents: 0,
        deltaAvg,
        deltaPct,
        trend: emerging ? "emerging" : "steady",
      };
    }
  }

  return steady(recentAvg, baselineAvg);
}

function factorStats(events: EventLike[], dim: Dimension, latestYear: string): FactorStat[] {
  const buckets = new Map<string, EventLike[]>();
  for (const e of events) {
    const v = dimensionValue(e, dim);
    const list = buckets.get(v);
    if (list) list.push(e);
    else buckets.set(v, [e]);
  }
  const totalAttendees = events.reduce((s, e) => s + e.attendees, 0);
  const baseline = events.filter((e) => yearOf(e.date) !== latestYear);

  const stats: FactorStat[] = [];
  for (const [value, list] of buckets) {
    const attendees = list.map((e) => e.attendees);
    const recentList = list.filter((e) => yearOf(e.date) === latestYear);
    const baselineList = list.filter((e) => yearOf(e.date) !== latestYear);
    const t = trendFor(recentList, baselineList, baseline);
    stats.push({
      value,
      events: list.length,
      attendees: attendees.reduce((s, v) => s + v, 0),
      share: totalAttendees > 0 ? attendees.reduce((s, v) => s + v, 0) / totalAttendees : 0,
      avgAttendees: mean(attendees),
      medianAttendees: median(attendees),
      ...t,
    });
  }
  return stats.sort((a, b) => b.avgAttendees - a.avgAttendees || b.events - a.events || a.value.localeCompare(b.value));
}

function nameCounts(events: EventLike[], pick: (e: EventLike) => string): NameCount[] {
  const map = new Map<string, EventLike[]>();
  for (const e of events) {
    const key = pick(e);
    const list = map.get(key);
    if (list) list.push(e);
    else map.set(key, [e]);
  }
  return [...map.entries()]
    .map(([value, list]) => ({
      value,
      events: list.length,
      attendees: list.reduce((s, e) => s + e.attendees, 0),
      avgAttendees: mean(list.map((e) => e.attendees)),
    }))
    .sort((a, b) => b.attendees - a.attendees || b.events - a.events || a.value.localeCompare(b.value));
}

function yearDetail(year: string, list: EventLike[]): YearDetail {
  const monthly: MonthStat[] = Array.from({ length: 12 }, (_, i) => {
    const monthEvents = list.filter((e) => Number(e.date.slice(5, 7)) === i + 1);
    return {
      month: i + 1,
      events: monthEvents.length,
      attendees: monthEvents.reduce((s, e) => s + e.attendees, 0),
      avgAttendees: monthEvents.length > 0 ? mean(monthEvents.map((e) => e.attendees)) : 0,
    };
  });
  const ext = extent(list);
  return {
    year,
    from: ext.from,
    to: ext.to,
    events: list.length,
    attendees: list.reduce((s, e) => s + e.attendees, 0),
    avgAttendees: mean(list.map((e) => e.attendees)),
    medianAttendees: median(list.map((e) => e.attendees)),
    weekendEvents: list.filter((e) => e.timing === "Weekend").length,
    weekdayEvents: list.filter((e) => e.timing === "Weekday").length,
    onlineEvents: list.filter((e) => e.mode === "Online").length,
    offlineEvents: list.filter((e) => e.mode === "Offline").length,
    topTypes: nameCounts(list, (e) => e.eventType).slice(0, 8),
    topTopics: nameCounts(list, (e) => e.topic).slice(0, 8),
    monthly,
    topEvents: [...list]
      .sort((a, b) => b.attendees - a.attendees || a.date.localeCompare(b.date))
      .slice(0, 5)
      .map((e) => ({ name: e.name, date: e.date, eventType: e.eventType, topic: e.topic, attendees: e.attendees })),
  };
}

function weekdayOf(date: string): number | null {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return Number.isNaN(dt.getTime()) ? null : dt.getUTCDay();
}

function buildWeekdays(events: EventLike[]): WeekdayStat[] {
  const buckets = new Map<number, EventLike[]>();
  for (const e of events) {
    const day = weekdayOf(e.date);
    if (day == null) continue;
    const list = buckets.get(day);
    if (list) list.push(e);
    else buckets.set(day, [e]);
  }
  return WEEKDAY_ORDER.map((day) => {
    const list = buckets.get(day) ?? [];
    return {
      day,
      label: WEEKDAY_LABELS[day],
      events: list.length,
      attendees: list.reduce((s, e) => s + e.attendees, 0),
      avgAttendees: list.length > 0 ? mean(list.map((e) => e.attendees)) : 0,
    };
  });
}

function buildSizeDistribution(events: EventLike[]): { label: string; events: number; attendees: number }[] {
  const buckets: { label: string; test: (n: number) => boolean }[] = [
    { label: "Under 50", test: (n) => n < 50 },
    { label: "50–149", test: (n) => n >= 50 && n < 150 },
    { label: "150–349", test: (n) => n >= 150 && n < 350 },
    { label: "350+", test: (n) => n >= 350 },
  ];
  return buckets.map((b) => {
    const list = events.filter((e) => b.test(e.attendees));
    return { label: b.label, events: list.length, attendees: list.reduce((s, e) => s + e.attendees, 0) };
  });
}

function buildQuality(events: EventLike[], uploads: UploadRecord[]): DataQuality {
  const audiences = new Set(events.map((e) => e.audience));
  const registered = events.filter((e) => e.registrations != null && e.registrations > 0);
  return {
    rows: events.length,
    uploads: uploads.length,
    skippedRows: uploads.reduce((s, u) => s + u.skippedCount, 0),
    registrationsRecorded: registered.length,
    generalTopics: events.filter((e) => e.topic === "General").length,
    otherTypes: events.filter((e) => e.eventType === "Other").length,
    zeroParticipantEvents: events.filter((e) => e.attendees === 0).length,
    singleValueAudience: audiences.size === 1 ? [...audiences][0] : null,
    years: [...new Set(events.map((e) => yearOf(e.date)).filter(Boolean))].sort(),
    sources: [...new Set(uploads.map((u) => u.filename))],
  };
}

function shareText(part: number, total: number): string {
  if (total <= 0) return "0%";
  const pct = Math.round((part / total) * 100);
  return `${pct}%`;
}

function buildRecommendations(
  events: EventLike[],
  latestYear: string,
  factors: Record<Dimension, FactorStat[]>,
  flags: TrendFlag[],
  quality: DataQuality,
  years: YearDetail[],
): Recommendation[] {
  const recs: Recommendation[] = [];
  const totalAttendees = events.reduce((s, e) => s + e.attendees, 0);
  const overallAvg = mean(events.map((e) => e.attendees));
  const earliest = years[0]?.year ?? latestYear;
  const latest = years[years.length - 1];
  const span = `${years.length} ${years.length === 1 ? "year" : "years"} · ${earliest}–${latestYear}`;

  // 1. Programme mix: which event type fills the room.
  const types = factors.eventType.filter((s) => s.events >= 3 && s.value !== "Other");
  if (types.length > 0) {
    const top = types[0];
    const multiple = overallAvg > 0 ? top.avgAttendees / overallAvg : null;
    recs.push({
      id: "programme-top-type",
      kind: "programme",
      title: `${top.value} events draw the biggest rooms.`,
      detail:
        `Across ${top.events} events, ${top.value} averaged ${Math.round(top.avgAttendees)} participants per event` +
        (multiple != null ? ` — ${multiple.toFixed(1)}× your overall average of ${Math.round(overallAvg)}.` : ".") +
        ` It accounts for ${shareText(top.attendees, totalAttendees)} of all participants on record. Lean on it for flagship dates, and budget capacity closer to ${Math.round(top.avgAttendees)} people.`,
      metric: `${Math.round(top.avgAttendees)} participants / event`,
      sample: `${top.events} events · ${span}`,
      confidence: confidenceFor(top.events),
      evidence: types.slice(0, 3).map((s) => ({
        label: s.value,
        value: `${Math.round(s.avgAttendees)} avg · ${s.events} events`,
      })),
    });
  }

  // 2. Timing: weekday vs weekend, plus a type-level exception if one exists.
  const timing = factors.timing;
  const weekday = timing.find((s) => s.value === "Weekday");
  const weekend = timing.find((s) => s.value === "Weekend");
  if (weekday && weekend && weekday.events >= 3 && weekend.events >= 3 && overallAvg > 0) {
    const better = weekday.avgAttendees >= weekend.avgAttendees ? weekday : weekend;
    const other = better === weekday ? weekend : weekday;
    const gapPct = (better.avgAttendees - other.avgAttendees) / other.avgAttendees;
    const gapAbs = better.avgAttendees - other.avgAttendees;
    if (Math.abs(gapPct) >= 0.15 && Math.abs(gapAbs) >= 5) {
      recs.push({
        id: "timing-overall",
        kind: "timing",
        title: `${better.value} events average ${Math.round(gapAbs)} more participants.`,
        detail: `${better.value} events averaged ${Math.round(better.avgAttendees)} participants (${better.events} events) against ${Math.round(other.avgAttendees)} for ${other.value} events (${other.events} events) — a ${Math.round(gapPct * 100)}% gap. That is the overall pattern in your sheets; the planner shows whether a specific format behaves differently.`,
        metric: `${Math.round(better.avgAttendees)} vs ${Math.round(other.avgAttendees)} participants / event`,
        sample: `${better.events} ${better.value.toLowerCase()} · ${other.events} ${other.value.toLowerCase()} events`,
        confidence: confidenceFor(Math.min(better.events, other.events)),
        evidence: timing.map((s) => ({
          label: s.value,
          value: `${Math.round(s.avgAttendees)} avg · ${s.events} events`,
        })),
      });
    }
  }
  // Type-level timing exception (a format that does better on the other side of the week).
  const typeTimingRows: { type: string; better: FactorStat; other: FactorStat; gapPct: number; gapAbs: number }[] = [];
  for (const typeStat of types.slice(0, 6)) {
    const list = events.filter((e) => e.eventType === typeStat.value);
    const wd = list.filter((e) => e.timing === "Weekday");
    const we = list.filter((e) => e.timing === "Weekend");
    if (wd.length < 3 || we.length < 3) continue;
    const wdAvg = mean(wd.map((e) => e.attendees));
    const weAvg = mean(we.map((e) => e.attendees));
    const betterTiming = wdAvg >= weAvg ? "Weekday" : "Weekend";
    const betterAvg = Math.max(wdAvg, weAvg);
    const otherAvg = Math.min(wdAvg, weAvg);
    const gapAbs = betterAvg - otherAvg;
    const gapPct = otherAvg > 0 ? gapAbs / otherAvg : 0;
    if (gapPct >= 0.2 && gapAbs >= 5 && betterTiming === "Weekend") {
      // Only surface a weekend exception when the overall pattern points to weekdays.
      const overallWeekday = weekday && weekend ? weekday.avgAttendees >= weekend.avgAttendees : false;
      if (overallWeekday) {
        typeTimingRows.push({
          type: typeStat.value,
          better: {
            ...typeStat,
            value: "Weekend",
            events: we.length,
            avgAttendees: weAvg,
          },
          other: {
            ...typeStat,
            value: "Weekday",
            events: wd.length,
            avgAttendees: wdAvg,
          },
          gapPct,
          gapAbs,
        });
      }
    }
  }
  if (typeTimingRows.length > 0) {
    const best = typeTimingRows.sort((a, b) => b.gapPct - a.gapPct)[0];
    recs.push({
      id: "timing-type-exception",
      kind: "timing",
      title: `${best.type} events beat their weekday average on weekends.`,
      detail: `Weekend ${best.type} events averaged ${Math.round(best.better.avgAttendees)} participants (${best.better.events} events) against ${Math.round(best.other.avgAttendees)} on weekdays (${best.other.events} events) — ${Math.round(best.gapPct * 100)}% higher. This runs against the overall weekday pattern, so it is worth testing deliberately.`,
      metric: `${Math.round(best.better.avgAttendees)} vs ${Math.round(best.other.avgAttendees)} participants / event`,
      sample: `${best.better.events} weekend · ${best.other.events} weekday events`,
      confidence: confidenceFor(Math.min(best.better.events, best.other.events)),
      evidence: [
        { label: "Weekend", value: `${Math.round(best.better.avgAttendees)} avg · ${best.better.events} events` },
        { label: "Weekday", value: `${Math.round(best.other.avgAttendees)} avg · ${best.other.events} events` },
      ],
    });
  }

  // 3. Topic momentum from the trend flags.
  const topicFlags = flags
    .filter((f) => f.dimension === "topic" && f.value !== "General")
    .sort((a, b) => Math.abs(b.deltaPct) * Math.sqrt(Math.min(b.recentEvents, 8)) - Math.abs(a.deltaPct) * Math.sqrt(Math.min(a.recentEvents, 8)));
  for (const flag of topicFlags.slice(0, 3)) {
    const pctText = `${flag.deltaPct > 0 ? "+" : "−"}${Math.abs(Math.round(flag.deltaPct * 100))}%`;
    if (flag.trend === "falling") {
      recs.push({
        id: `topic-${flag.value}`,
        kind: "risk",
        title: `${flag.value} is drawing smaller rooms than before.`,
        detail: `${flag.value} averaged ${Math.round(flag.recentAvg)} participants per event in ${latestYear} (${flag.recentEvents} events) against ${Math.round(flag.baselineAvg)} in earlier years — ${pctText}. Recent events do not guarantee the old turnout; refresh the format or pair it with a stronger topic if you plan it again.`,
        metric: `${Math.round(flag.recentAvg)} vs ${Math.round(flag.baselineAvg)} participants / event`,
        sample: `${flag.recentEvents} events in ${latestYear} · ${flag.baselineEvents} earlier`,
        confidence: confidenceFor(Math.min(flag.recentEvents, flag.baselineEvents)),
        evidence: [
          { label: `${latestYear} avg`, value: `${Math.round(flag.recentAvg)} participants` },
          { label: "Earlier avg", value: `${Math.round(flag.baselineAvg)} participants` },
        ],
      });
    } else {
      recs.push({
        id: `topic-${flag.value}`,
        kind: "topic",
        title: flag.trend === "emerging" ? `${flag.value} is a new draw on your sheet.` : `${flag.value} is gaining ground.`,
        detail:
          flag.trend === "emerging"
            ? `${flag.value} appears only in ${latestYear}: ${flag.recentEvents} events averaged ${Math.round(flag.recentAvg)} participants, against an earlier-years average of ${Math.round(flag.baselineAvg)} across all events. It is early, so treat this as a test signal rather than a proven trend.`
            : `${flag.value} averaged ${Math.round(flag.recentAvg)} participants per event in ${latestYear} (${flag.recentEvents} events) against ${Math.round(flag.baselineAvg)} in earlier years — ${pctText}. Put it on the next calendar before it cools.`,
        metric: `${Math.round(flag.recentAvg)} vs ${Math.round(flag.baselineAvg)} participants / event`,
        sample: `${flag.recentEvents} events in ${latestYear} · ${flag.baselineEvents} earlier`,
        confidence: confidenceFor(flag.recentEvents),
        evidence: [
          { label: `${latestYear} avg`, value: `${Math.round(flag.recentAvg)} participants` },
          { label: "Earlier avg", value: `${Math.round(flag.baselineAvg)} participants` },
        ],
      });
    }
  }
  if (topicFlags.length === 0) {
    const topTopic = factors.topic.find((s) => s.value !== "General" && s.events >= 3);
    if (topTopic) {
      recs.push({
        id: "topic-top",
        kind: "topic",
        title: `${topTopic.value} is your strongest topic on average.`,
        detail: `${topTopic.value} averaged ${Math.round(topTopic.avgAttendees)} participants across ${topTopic.events} events, against ${Math.round(overallAvg)} across all events. No topic clears the ±20% / ±5 participant trend threshold between ${latestYear} and earlier years yet.`,
        metric: `${Math.round(topTopic.avgAttendees)} participants / event`,
        sample: `${topTopic.events} events · ${span}`,
        confidence: confidenceFor(topTopic.events),
        evidence: [{ label: topTopic.value, value: `${Math.round(topTopic.avgAttendees)} avg · ${topTopic.events} events` }],
      });
    } else if (quality.generalTopics > 0) {
      recs.push({
        id: "topic-missing",
        kind: "ops",
        title: "Topic cannot be compared yet.",
        detail: `${quality.generalTopics} of ${quality.rows} events have no domain/topic on the sheet and are grouped as General; no specific topic has the 3 events needed for a topic recommendation. Fill the Domain column for future events to unlock topic trends.`,
        metric: `${quality.generalTopics} events without a topic`,
        sample: `${quality.rows} rows on file`,
        confidence: "high",
        evidence: [{ label: "General (blank domain)", value: `${quality.generalTopics} events` }],
      });
    }
  }

  // 4. Mode comparison.
  const online = factors.mode.find((s) => s.value === "Online");
  const offline = factors.mode.find((s) => s.value === "Offline");
  if (online && offline && online.events >= 3 && offline.events >= 3) {
    const better = online.avgAttendees >= offline.avgAttendees ? online : offline;
    const other = better === online ? offline : online;
    const gapPct = other.avgAttendees > 0 ? (better.avgAttendees - other.avgAttendees) / other.avgAttendees : 0;
    if (Math.abs(gapPct) >= 0.15 && Math.abs(better.avgAttendees - other.avgAttendees) >= 5) {
      recs.push({
        id: "format-mode",
        kind: "format",
        title: `${better.value} events average more participants per event.`,
        detail: `${better.value} events averaged ${Math.round(better.avgAttendees)} participants (${better.events} events) against ${Math.round(other.avgAttendees)} for ${other.value} events (${other.events} events) — a ${Math.round(gapPct * 100)}% gap. ${better.events < 25 ? `The ${better.value.toLowerCase()} sample is small (${better.events} events), so re-check after more of them are logged.` : "The sample is broad enough to plan around."}`,
        metric: `${Math.round(better.avgAttendees)} vs ${Math.round(other.avgAttendees)} participants / event`,
        sample: `${better.events} ${better.value.toLowerCase()} · ${other.events} ${other.value.toLowerCase()} events`,
        confidence: confidenceFor(Math.min(better.events, other.events)),
        evidence: factors.mode.map((s) => ({
          label: s.value,
          value: `${Math.round(s.avgAttendees)} avg · ${s.events} events`,
        })),
      });
    }
  }

  // 5. Seasonality: strongest months and peak workload months.
  const monthTotals = Array.from({ length: 12 }, (_, i) => {
    const list = events.filter((e) => Number(e.date.slice(5, 7)) === i + 1);
    return {
      label: MONTH_LABELS[i],
      events: list.length,
      attendees: list.reduce((s, e) => s + e.attendees, 0),
      avgAttendees: list.length > 0 ? mean(list.map((e) => e.attendees)) : 0,
    };
  });
  const solidMonths = monthTotals.filter((m) => m.events >= 5);
  if (solidMonths.length >= 3 && overallAvg > 0) {
    const ranked = [...solidMonths].sort((a, b) => b.avgAttendees - a.avgAttendees);
    const top = ranked[0];
    const rel = (top.avgAttendees - overallAvg) / overallAvg;
    if (rel >= 0.25) {
      recs.push({
        id: "season-best-months",
        kind: "season",
        title: `${top.label} is your strongest month for turnout.`,
        detail: `${top.label} events averaged ${Math.round(top.avgAttendees)} participants (${top.events} events pooled across ${years.length} years), ${Math.round(rel * 100)}% above the overall average of ${Math.round(overallAvg)}. The next strongest months are ${ranked
          .slice(1, 3)
          .map((m) => `${m.label} (${Math.round(m.avgAttendees)})`)
          .join(" and ")}.`,
        metric: `${Math.round(top.avgAttendees)} participants / event`,
        sample: `${top.events} ${top.label} events · ${span}`,
        confidence: confidenceFor(top.events),
        evidence: ranked.slice(0, 3).map((m) => ({
          label: m.label,
          value: `${Math.round(m.avgAttendees)} avg · ${m.events} events`,
        })),
      });
    }
  }
  const busyMonths = [...monthTotals].filter((m) => m.events > 0).sort((a, b) => b.events - a.events).slice(0, 3);
  if (busyMonths.length === 3 && busyMonths[0].events >= 5) {
    const combined = busyMonths.reduce((s, m) => s + m.events, 0);
    recs.push({
      id: "season-workload",
      kind: "ops",
      title: `Team workload peaks in ${busyMonths.map((m) => m.label).join(", ")}.`,
      detail: `Those three months carry ${combined} of ${events.length} events (${shareText(combined, events.length)}) across ${years.length} years. Schedule volunteer rosters, venue bookings and documentation handovers with that peak in mind, and keep lighter months for planning and reporting.`,
      metric: `${combined} events in 3 months`,
      sample: `${events.length} events · ${span}`,
      confidence: "high",
      evidence: busyMonths.map((m) => ({ label: m.label, value: `${m.events} events · ${Math.round(m.avgAttendees)} avg` })),
    });
  }

  // 6. Event-size portfolio: small events vs big-room events.
  if (events.length >= 10 && totalAttendees > 0) {
    const sorted = [...events].sort((a, b) => b.attendees - a.attendees);
    const topCount = Math.max(1, Math.ceil(sorted.length * 0.1));
    const topShare = sorted.slice(0, topCount).reduce((s, e) => s + e.attendees, 0);
    const under50 = events.filter((e) => e.attendees < 50).length;
    const big = events.filter((e) => e.attendees >= 150).length;
    recs.push({
      id: "ops-portfolio",
      kind: "ops",
      title: "A small slice of events carries most participants.",
      detail: `The ${topCount} biggest events (top 10% of ${events.length}) account for ${shareText(topShare, totalAttendees)} of all participants. ${shareText(under50, events.length)} of events had under 50 participants and ${shareText(big, events.length)} had 150 or more. Plan room size and volunteer cover by tier — not one average for every event.`,
      metric: `${shareText(topShare, totalAttendees)} of participants from ${topCount} events`,
      sample: `${events.length} events · ${span}`,
      confidence: "high",
      evidence: [
        { label: "Under 50 participants", value: `${under50} events (${shareText(under50, events.length)})` },
        { label: "150+ participants", value: `${big} events (${shareText(big, events.length)})` },
      ],
    });
  }

  // 7. Year-on-year direction of average turnout.
  if (years.length >= 2 && latest) {
    const earlier = events.filter((e) => yearOf(e.date) !== latestYear);
    const earlierAvg = mean(earlier.map((e) => e.attendees));
    if (earlierAvg > 0) {
      const deltaPct = (latest.avgAttendees - earlierAvg) / earlierAvg;
      const deltaAbs = latest.avgAttendees - earlierAvg;
      if (Math.abs(deltaPct) >= 0.1 && Math.abs(deltaAbs) >= 3) {
        const down = deltaPct < 0;
        const prev = years[years.length - 2];
        recs.push({
          id: "year-momentum",
          kind: down ? "risk" : "programme",
          title: down ? `Events are smaller than in earlier years.` : `Events are larger than in earlier years.`,
          detail: `${latestYear} events averaged ${Math.round(latest.avgAttendees)} participants (${latest.events} events, ${latest.attendees} total) against ${Math.round(earlierAvg)} across earlier years — ${deltaPct > 0 ? "+" : "−"}${Math.abs(Math.round(deltaPct * 100))}% per event. Total participants are ${latest.attendees >= prev.attendees ? "higher" : "lower"} than ${prev.year}: ${latest.attendees} in ${latestYear} vs ${prev.attendees} in ${prev.year}.`,
          metric: `${Math.round(latest.avgAttendees)} vs ${Math.round(earlierAvg)} participants / event`,
          sample: `${latest.events} events in ${latestYear} · ${earlier.length} earlier`,
          confidence: confidenceFor(Math.min(latest.events, earlier.length)),
          evidence: [
            { label: `${latestYear} avg`, value: `${Math.round(latest.avgAttendees)} participants` },
            { label: "Earlier avg", value: `${Math.round(earlierAvg)} participants` },
            { label: `${latestYear} total`, value: `${latest.attendees} participants` },
            { label: `${prev.year} total`, value: `${prev.attendees} participants` },
          ],
        });
      }
    }
  }

  // 8. Next-event playbook derived from the same data through the forecast model.
  const programme = types[0];
  const topicStat =
    factors.topic.find((s) => s.value !== "General" && s.events >= 3) ??
    factors.topic.find((s) => s.value !== "General");
  const timingPick =
    weekday && weekend
      ? weekday.avgAttendees >= weekend.avgAttendees
        ? "Weekday"
        : "Weekend"
      : timing[0]?.value;
  const modePick = factors.mode[0]?.value;
  const audiencePick = factors.audience[0]?.value;
  if (programme && topicStat && timingPick && modePick && audiencePick) {
    const input: ForecastInput = {
      eventType: programme.value,
      timing: timingPick,
      mode: modePick,
      audience: audiencePick,
      topic: topicStat.value,
    };
    const fc = forecast(events as EventRecord[], input);
    if (fc.coverage >= 0.8 && fc.matchedEventsTotal >= 1) {
      recs.push({
        id: "playbook",
        kind: "programme",
        title: `Next event playbook: ${programme.value} · ${timingPick} · ${topicStat.value}.`,
        detail: `Using your ${fc.matchedEventsTotal} past events that share these factors, the model expects about ${Math.round(fc.predicted)} participants (likely range ${fc.low}–${fc.high}). ${fc.confidence === "low" ? "The matching sample is thin, so treat this as a direction, not a booking number." : "Room-booking and catering can use the low and high ends of the range."}`,
        metric: `~${Math.round(fc.predicted)} participants (${fc.low}–${fc.high})`,
        sample: `${fc.matchedEventsTotal} similar events · ${span}`,
        confidence: fc.confidence,
        evidence: fc.breakdown.slice(0, 5).map((b) => ({
          label: b.label,
          value: b.supported ? `${b.level} · ${Math.round((b.effectPct + b.momentumPct) * 100) > 0 ? "+" : ""}${Math.round((b.effectPct + b.momentumPct) * 100)}%` : `${b.level} · no history`,
        })),
      });
    }
  }

  // 9. Documentation gaps that block better analysis.
  if (quality.registrationsRecorded === 0) {
    recs.push({
      id: "ops-registrations",
      kind: "ops",
      title: "Add a registrations column to future sheets.",
      detail: `${quality.rows} events on file record participants only — no registrations. Show-up rate (participants ÷ registrations) cannot be computed from this data, which is why every number here is participants per event, never a percentage of sign-ups. Adding a registrations column in the sheet next year unlocks conversion analysis.`,
      metric: `${quality.registrationsRecorded} of ${quality.rows} rows have registrations`,
      sample: `${quality.uploads} ${quality.uploads === 1 ? "sheet" : "sheets"} uploaded`,
      confidence: "high",
      evidence: [{ label: "Participants metric", value: "used throughout instead of rate" }],
    });
  }
  if (quality.singleValueAudience) {
    recs.push({
      id: "ops-audience",
      kind: "ops",
      title: "Record who each event is for.",
      detail: `Every one of the ${quality.rows} events is recorded with audience "${quality.singleValueAudience}", so audience comparisons carry no signal. Adding a short audience column (students, founders, professionals, public) lets the deck compare groups.`,
      metric: `1 audience value across ${quality.rows} rows`,
      sample: "audience column not present on the sheet",
      confidence: "high",
      evidence: [{ label: "Audience values", value: quality.singleValueAudience }],
    });
  }
  if (quality.generalTopics > 0 && topicFlags.length > 0) {
    recs.push({
      id: "ops-topics",
      kind: "ops",
      title: `${quality.generalTopics} events have no domain recorded.`,
      detail: `${shareText(quality.generalTopics, quality.rows)} of events are grouped as "General" because the Domain column is blank on the sheet. They still count in totals, but they are left out of topic trends and recommendations. Filling the domain on future rows sharpens topic analysis.`,
      metric: `${quality.generalTopics} of ${quality.rows} events`,
      sample: `${quality.generalTopics} rows grouped as General`,
      confidence: "high",
      evidence: [{ label: "General (blank domain)", value: `${shareText(quality.generalTopics, quality.rows)} of events` }],
    });
  }

  return recs;
}

export function buildDashboard(eventsInput: EventRecord[], uploads: UploadRecord[]): DashboardData {
  const events = [...eventsInput].sort((a, b) => a.date.localeCompare(b.date));
  const uploadsSafe = uploads ?? [];

  if (events.length === 0) {
    const emptyFactors = Object.fromEntries(DIMENSIONS.map((d) => [d.key, [] as FactorStat[]])) as Record<Dimension, FactorStat[]>;
    return {
      hasData: false,
      referenceDate: null,
      overview: {
        events: 0,
        attendees: 0,
        avgAttendees: 0,
        medianAttendees: 0,
        largestEvent: null,
        registrations: null,
        from: null,
        to: null,
        latestYear: null,
        priorYear: null,
        latestYearAvg: null,
        priorYearAvg: null,
        latestYearAttendees: null,
        priorYearAttendees: null,
        deltaAvg: null,
        deltaPct: null,
        distinctValues: { eventType: 0, timing: 0, mode: 0, audience: 0, topic: 0 },
      },
      yearly: [],
      years: [],
      factors: emptyFactors,
      flags: [],
      recommendations: [],
      quality: buildQuality([], uploadsSafe),
      sizeDistribution: [],
      weekdays: [],
      recentEvents: [],
      uploads: uploadsSafe,
    };
  }

  const yearKeys = [...new Set(events.map((e) => yearOf(e.date)).filter(Boolean))].sort();
  const latestYear = yearKeys[yearKeys.length - 1] ?? "";
  const priorYear = yearKeys.length >= 2 ? yearKeys[yearKeys.length - 2] : null;

  const factors = Object.fromEntries(
    DIMENSIONS.map((d) => [d.key, factorStats(events, d.key, latestYear)]),
  ) as Record<Dimension, FactorStat[]>;

  const recent = events.filter((e) => yearOf(e.date) === latestYear);
  const baseline = events.filter((e) => yearOf(e.date) !== latestYear);
  const latestAvg = recent.length > 0 ? mean(recent.map((e) => e.attendees)) : null;
  const baselineAvg = baseline.length > 0 ? mean(baseline.map((e) => e.attendees)) : null;
  const priorList = priorYear ? events.filter((e) => yearOf(e.date) === priorYear) : [];
  const priorAvg = priorList.length > 0 ? mean(priorList.map((e) => e.attendees)) : null;
  const deltaAvg = latestAvg != null && baselineAvg != null ? latestAvg - baselineAvg : null;
  const deltaPct = deltaAvg != null && baselineAvg != null && baselineAvg > 0 ? deltaAvg / baselineAvg : null;

  const yearly: YearlyPoint[] = yearKeys.map((year) => {
    const list = events.filter((e) => yearOf(e.date) === year);
    return {
      year,
      label: year,
      events: list.length,
      attendees: list.reduce((s, e) => s + e.attendees, 0),
      avgAttendees: mean(list.map((e) => e.attendees)),
      medianAttendees: median(list.map((e) => e.attendees)),
    };
  });

  const years = yearly.map((p) => yearDetail(p.year, events.filter((e) => yearOf(e.date) === p.year)));

  const flags: TrendFlag[] = [];
  for (const d of DIMENSIONS) {
    for (const s of factors[d.key]) {
      if (s.trend === "steady" || s.baselineAvg == null || s.recentAvg == null || s.deltaAvg == null || s.deltaPct == null) continue;
      flags.push({
        dimension: d.key,
        dimensionLabel: d.label,
        value: s.value,
        deltaAvg: s.deltaAvg,
        deltaPct: s.deltaPct,
        recentAvg: s.recentAvg,
        baselineAvg: s.baselineAvg,
        recentEvents: s.recentEvents,
        baselineEvents: s.baselineEvents,
        trend: s.trend,
      });
    }
  }
  flags.sort(
    (a, b) =>
      Math.abs(b.deltaPct) * Math.sqrt(Math.min(b.recentEvents, 8)) -
      Math.abs(a.deltaPct) * Math.sqrt(Math.min(a.recentEvents, 8)),
  );

  const quality = buildQuality(events, uploadsSafe);
  const ext = extent(events);
  const largest = [...events].sort((a, b) => b.attendees - a.attendees)[0] ?? null;
  const registrationsRecorded = events.filter((e) => e.registrations != null && e.registrations > 0);
  const totalRegistrations =
    registrationsRecorded.length > 0 ? registrationsRecorded.reduce((s, e) => s + (e.registrations ?? 0), 0) : null;

  return {
    hasData: true,
    referenceDate: ext.to,
    overview: {
      events: events.length,
      attendees: events.reduce((s, e) => s + e.attendees, 0),
      avgAttendees: mean(events.map((e) => e.attendees)),
      medianAttendees: median(events.map((e) => e.attendees)),
      largestEvent: largest ? { name: largest.name, date: largest.date, attendees: largest.attendees } : null,
      registrations: totalRegistrations,
      from: ext.from,
      to: ext.to,
      latestYear: latestYear || null,
      priorYear,
      latestYearAvg: latestAvg,
      priorYearAvg: priorAvg,
      latestYearAttendees: recent.reduce((s, e) => s + e.attendees, 0),
      priorYearAttendees: priorList.length > 0 ? priorList.reduce((s, e) => s + e.attendees, 0) : null,
      deltaAvg,
      deltaPct,
      distinctValues: Object.fromEntries(DIMENSIONS.map((d) => [d.key, factors[d.key].length])) as Record<Dimension, number>,
    },
    yearly,
    years,
    factors,
    flags: flags.slice(0, 10),
    recommendations: buildRecommendations(events, latestYear, factors, flags, quality, years),
    quality,
    sizeDistribution: buildSizeDistribution(events),
    weekdays: buildWeekdays(events),
    recentEvents: [...events].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    uploads: uploadsSafe,
  };
}

function weightedMean(events: EventLike[], latestYearNum: number): number {
  if (events.length === 0) return 0;
  let num = 0;
  let den = 0;
  for (const e of events) {
    const y = Number(yearOf(e.date));
    const age = Number.isFinite(y) ? Math.max(0, latestYearNum - y) : 0;
    const w = Math.pow(0.5, age);
    num += e.attendees * w;
    den += w;
  }
  return den > 0 ? num / den : 0;
}

export function forecast(eventsInput: EventRecord[], input: ForecastInput): ForecastResult {
  const events: EventLike[] = [...eventsInput].sort((a, b) => a.date.localeCompare(b.date));
  if (events.length === 0) throw new Error("No historical events to forecast from.");

  const yearKeys = [...new Set(events.map((e) => yearOf(e.date)).filter(Boolean))].sort();
  const latestYear = yearKeys[yearKeys.length - 1] ?? "";
  const latestYearNum = Number(latestYear) || 0;

  const baseAvg = weightedMean(events, latestYearNum);

  // Weighted spread of log(participants + 1) sets the width of the range.
  let muLog = 0;
  let wSum = 0;
  for (const e of events) {
    const y = Number(yearOf(e.date));
    const w = Math.pow(0.5, Math.max(0, latestYearNum - y));
    muLog += Math.log(e.attendees + 1) * w;
    wSum += w;
  }
  muLog = wSum > 0 ? muLog / wSum : 0;
  let varLog = 0;
  for (const e of events) {
    const y = Number(yearOf(e.date));
    const w = Math.pow(0.5, Math.max(0, latestYearNum - y));
    varLog += Math.pow(Math.log(e.attendees + 1) - muLog, 2) * w;
  }
  const sigma = Math.min(1.6, Math.max(0.25, Math.sqrt((wSum > 0 ? varLog / wSum : 0.16))));

  const breakdown: ForecastBreakdown[] = [];
  const missingLevels: string[] = [];
  let logSum = 0;
  let coverage = 0;
  let matchedEventsTotal = 0;
  const validLevels: number[] = [baseAvg];

  if (baseAvg <= 0) {
    throw new Error("Events on file have no participants to learn from.");
  }

  for (const d of DIMENSIONS) {
    const level = input[d.key];
    const matching = events.filter((e) => dimensionValue(e, d.key) === level);
    let effectPct = 0;
    let momentumPct = 0;
    let levelAvg: number | null = null;
    let supported = false;

    if (matching.length > 0) {
      supported = true;
      coverage += 1;
      levelAvg = weightedMean(matching, latestYearNum);
      const ratio = Math.min(4, Math.max(0.25, levelAvg / baseAvg));
      const shrink = matching.length / (matching.length + 3);
      const effectLog = shrink * Math.log(ratio);
      effectPct = Math.exp(effectLog) - 1;
      logSum += effectLog;
      validLevels.push(levelAvg);

      if (d.key === "topic" || d.key === "eventType") {
        const recentList = matching.filter((e) => yearOf(e.date) === latestYear);
        const baselineList = matching.filter((e) => yearOf(e.date) !== latestYear);
        if (recentList.length >= 2 && baselineList.length >= 2) {
          const rAvg = mean(recentList.map((e) => e.attendees));
          const bAvg = mean(baselineList.map((e) => e.attendees));
          if (bAvg > 0) {
            const ratioM = Math.min(2, Math.max(0.5, rAvg / bAvg));
            const momentumLog = 0.4 * Math.log(ratioM);
            momentumPct = Math.exp(momentumLog) - 1;
            logSum += momentumLog;
          }
        }
      }
    } else {
      missingLevels.push(`${d.label}: ${level}`);
    }

    breakdown.push({
      dimension: d.key,
      label: d.label,
      level,
      levelAvg,
      matchedEvents: matching.length,
      effectPct,
      momentumPct,
      effectParticipants: baseAvg * (Math.exp(effectPct + momentumPct) - 1),
      supported,
    });
  }

  // Count events matching at least four of the five chosen factors.
  for (const e of events) {
    let matches = 0;
    for (const d of DIMENSIONS) {
      if (dimensionValue(e, d.key) === input[d.key]) matches += 1;
    }
    if (matches >= 4) matchedEventsTotal += 1;
  }

  const raw = baseAvg * Math.exp(logSum);
  const capHigh = Math.max(...validLevels) * 1.25;
  const capLow = Math.max(1, Math.min(...validLevels) * 0.6);
  const predicted = Math.min(capHigh, Math.max(capLow, raw));
  const halfWidth = sigma * (0.9 + Math.min(1, Math.max(0, 1 - matchedEventsTotal / 20)));
  const low = Math.max(0, Math.round(predicted * Math.exp(-halfWidth)));
  const high = Math.round(predicted * Math.exp(halfWidth));
  const rounded = Math.round(predicted);

  const confidence: ForecastResult["confidence"] =
    coverage >= 1 && matchedEventsTotal >= 8
      ? "high"
      : coverage >= 0.8 && matchedEventsTotal >= 3
        ? "medium"
        : "low";

  const distinctValues: Record<Dimension, number> = Object.fromEntries(
    DIMENSIONS.map((d) => [d.key, new Set(events.map((e) => dimensionValue(e, d.key))).size]),
  ) as Record<Dimension, number>;
  const considered = DIMENSIONS.filter((d) => distinctValues[d.key] > 1);
  const similar = events
    .map((e) => {
      const matches = considered.filter((d) => dimensionValue(e, d.key) === input[d.key]).length;
      return { ...(e as EventRecord), matchScore: considered.length > 0 ? matches / considered.length : 0 };
    })
    .filter((e) => e.matchScore >= 0.4)
    .sort((a, b) => b.matchScore - a.matchScore || b.date.localeCompare(a.date))
    .slice(0, 6);

  return {
    input,
    baseAvg,
    predicted: rounded,
    low,
    high,
    confidence,
    coverage: coverage / DIMENSIONS.length,
    breakdown,
    similar,
    missingLevels,
    matchedEventsTotal,
  };
}
