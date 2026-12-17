import { NextResponse } from "next/server";
import { buildDashboard } from "@/lib/analytics";
import { listEvents, listUploads } from "@/lib/repo";
import { DIMENSIONS } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const dataset = url.searchParams.get("dataset") ?? "events";
    const year = url.searchParams.get("year") ?? "";

    if (dataset === "events") {
      const events = listEvents()
        .filter((e) => !year || e.date.slice(0, 4) === year)
        .sort((a, b) => a.date.localeCompare(b.date));
      const csv = toCsv(
        ["Date", "Event", "Event Type", "Timing", "Mode", "Audience", "Topic", "Registrations", "Participants"],
        events.map((e) => [e.date, e.name, e.eventType, e.timing, e.mode, e.audience, e.topic, e.registrations ?? "", e.attendees]),
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="signal-deck-events${year ? `-${year}` : ""}.csv"`,
        },
      });
    }

    const data = buildDashboard(listEvents(), listUploads());

    if (dataset === "yearly") {
      const csv = toCsv(
        ["Year", "Events", "Participants", "Avg Participants per Event", "Median Participants per Event", "Weekend Events", "Weekday Events", "Online Events", "Offline Events"],
        data.years.map((y) => [
          y.year,
          y.events,
          y.attendees,
          Math.round(y.avgAttendees * 10) / 10,
          Math.round(y.medianAttendees * 10) / 10,
          y.weekendEvents,
          y.weekdayEvents,
          y.onlineEvents,
          y.offlineEvents,
        ]),
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="signal-deck-yearly-summary.csv"',
        },
      });
    }

    if (dataset === "factors") {
      const rows: (string | number | null)[][] = [];
      for (const d of DIMENSIONS) {
        for (const s of data.factors[d.key]) {
          rows.push([
            d.label,
            s.value,
            s.events,
            s.attendees,
            Math.round(s.avgAttendees * 10) / 10,
            Math.round(s.medianAttendees * 10) / 10,
            s.recentEvents,
            s.recentAvg != null ? Math.round(s.recentAvg * 10) / 10 : "",
            s.baselineEvents,
            s.baselineAvg != null ? Math.round(s.baselineAvg * 10) / 10 : "",
            s.deltaPct != null ? Math.round(s.deltaPct * 1000) / 10 : "",
            s.trend,
          ]);
        }
      }
      const csv = toCsv(
        ["Dimension", "Value", "Events", "Participants", "Avg Participants per Event", "Median Participants per Event", "Latest Year Events", "Latest Year Avg", "Earlier Events", "Earlier Avg", "Change %", "Trend"],
        rows,
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="signal-deck-factors.csv"',
        },
      });
    }

    return NextResponse.json({ error: "Unknown dataset. Use events, yearly or factors." }, { status: 400 });
  } catch (err) {
    console.error("export failed", err);
    return NextResponse.json({ error: "Could not export the data." }, { status: 500 });
  }
}
