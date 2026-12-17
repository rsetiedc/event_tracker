import type { DashboardData, YearDetail } from "./types";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function pctOf(part: number, total: number): string {
  if (total <= 0) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

function signedPct(a: number, b: number | null): string {
  if (b == null || b <= 0) return "n/a";
  const r = Math.round(((a - b) / b) * 100);
  if (r === 0) return "±0%";
  return `${r > 0 ? "+" : "−"}${Math.abs(r)}%`;
}

export function buildAnnualNarrative(data: DashboardData, year: YearDetail): string {
  const idx = data.years.findIndex((y) => y.year === year.year);
  const prev = idx > 0 ? data.years[idx - 1] : null;
  const lines: string[] = [];

  lines.push(
    `IEDC event summary — ${year.year}`,
    `Period: ${year.from ?? "—"} to ${year.to ?? "—"} · Source: uploaded event sheets only`,
    "",
    `Events held: ${year.events}`,
    `Total participants: ${year.attendees}`,
    `Average participants per event: ${Math.round(year.avgAttendees)} (median ${Math.round(year.medianAttendees)})`,
    `Weekday / weekend events: ${year.weekdayEvents} / ${year.weekendEvents}`,
    `Offline / online events: ${year.offlineEvents} / ${year.onlineEvents}`,
  );

  if (prev) {
    lines.push(
      `Against ${prev.year}: participants ${signedPct(year.attendees, prev.attendees)}, average participants per event ${signedPct(year.avgAttendees, prev.avgAttendees)} (${Math.round(prev.avgAttendees)} → ${Math.round(year.avgAttendees)})`,
    );
  }

  if (year.topTypes.length > 0) {
    const t = year.topTypes[0];
    lines.push(
      "",
      `Largest event type: ${t.value} — ${t.events} event${t.events === 1 ? "" : "s"}, ${t.attendees} participants (${pctOf(t.attendees, year.attendees)} of the year), ${Math.round(t.avgAttendees)} average per event.`,
    );
    const rest = year.topTypes.slice(1, 4);
    if (rest.length > 0) {
      lines.push(
        `Other event types: ${rest
          .map((r) => `${r.value} (${plural(r.events, "event", "events")}, ${r.attendees} participants)`)
          .join("; ")}.`,
      );
    }
  }

  const topics = year.topTopics.filter((t) => t.value !== "General");
  const general = year.topTopics.find((t) => t.value === "General");
  if (topics.length > 0) {
    lines.push(
      "",
      `Topics: ${topics
        .slice(0, 5)
        .map((t) => `${t.value} (${plural(t.events, "event", "events")}, ${t.attendees} participants)`)
        .join("; ")}.`,
    );
  }
  if (general) {
    lines.push(`Events with a blank domain (grouped as General): ${general.events} events, ${general.attendees} participants.`);
  }

  if (year.topEvents.length > 0) {
    const e = year.topEvents[0];
    lines.push(
      "",
      `Biggest event: ${e.name} (${e.date}) — ${e.attendees} participants.`,
      `Top events: ${year.topEvents.map((x) => `${x.name} (${x.attendees})`).join("; ")}.`,
    );
  }

  const activeMonths = year.monthly.filter((m) => m.events > 0);
  if (activeMonths.length > 0) {
    const busiest = [...activeMonths].sort((a, b) => b.events - a.events)[0];
    const bestAvg = [...activeMonths].sort((a, b) => b.avgAttendees - a.avgAttendees)[0];
    lines.push(
      "",
      `Active months: ${activeMonths.length} of 12. Busiest month by events: ${MONTH_NAMES[busiest.month - 1]} (${plural(busiest.events, "event", "events")}). Highest average per event: ${MONTH_NAMES[bestAvg.month - 1]} (${Math.round(bestAvg.avgAttendees)} across ${plural(bestAvg.events, "event", "events")}).`,
    );
  }

  lines.push(
    "",
    "Note: the uploaded sheets record participant counts only. No show-up rate is computed because no registrations column is present.",
  );
  return lines.join("\n");
}
