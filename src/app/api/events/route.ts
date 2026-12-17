import { NextResponse } from "next/server";
import { rateOf } from "@/lib/analytics";
import { listEvents, logSearch } from "@/lib/repo";
import { searchEvents } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    const eventType = url.searchParams.get("type") ?? "";
    const mode = url.searchParams.get("mode") ?? "";
    const topic = url.searchParams.get("topic") ?? "";
    const timing = url.searchParams.get("timing") ?? "";
    const year = url.searchParams.get("year") ?? "";

    let events = listEvents();
    if (year) events = events.filter((e) => e.date.slice(0, 4) === year);
    if (eventType) events = events.filter((e) => e.eventType === eventType);
    if (mode) events = events.filter((e) => e.mode === mode);
    if (topic) events = events.filter((e) => e.topic === topic);
    if (timing) events = events.filter((e) => e.timing === timing);
    if (q) {
      events = searchEvents(events, q);
      logSearch(q, events.length);
    }
    const withRate = events.map((e) => ({ ...e, rate: rateOf(e) }));
    const hasRegistrations = withRate.some((e) => e.rate != null);
    return NextResponse.json({ total: withRate.length, hasRegistrations, events: withRate });
  } catch (err) {
    console.error("events failed", err);
    return NextResponse.json({ error: "Could not load events." }, { status: 500 });
  }
}
