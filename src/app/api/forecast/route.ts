import { NextResponse } from "next/server";
import { forecast } from "@/lib/analytics";
import { listEvents } from "@/lib/repo";
import type { ForecastInput } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanText(v: unknown, max = 80): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > max) return null;
  return s;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send a JSON object with eventType, timing, mode, audience and topic." }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  const eventType = cleanText(b.eventType);
  const timing = cleanText(b.timing);
  const mode = cleanText(b.mode);
  const audience = cleanText(b.audience);
  const topic = cleanText(b.topic);

  const missing: string[] = [];
  if (!eventType) missing.push("eventType");
  if (!timing) missing.push("timing");
  if (!mode) missing.push("mode");
  if (!audience) missing.push("audience");
  if (!topic) missing.push("topic");
  if (missing.length > 0) {
    return NextResponse.json({ error: `Check these fields: ${missing.join(", ")}.` }, { status: 400 });
  }
  if (timing !== "Weekday" && timing !== "Weekend") {
    return NextResponse.json({ error: "timing must be Weekday or Weekend." }, { status: 400 });
  }

  const input: ForecastInput = {
    eventType: eventType!,
    timing,
    mode: mode!,
    audience: audience!,
    topic: topic!,
  };

  try {
    const events = listEvents();
    if (events.length === 0) {
      return NextResponse.json({ error: "Upload an event sheet before running a forecast." }, { status: 409 });
    }
    return NextResponse.json(forecast(events, input));
  } catch (err) {
    console.error("forecast failed", err);
    return NextResponse.json({ error: "Could not compute the forecast." }, { status: 500 });
  }
}
