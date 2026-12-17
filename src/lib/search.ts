import type { EventRecord } from "./types";

const FIELD_WEIGHTS: { field: keyof Pick<EventRecord, "name" | "topic" | "eventType" | "audience" | "mode" | "date">; weight: number }[] = [
  { field: "name", weight: 4 },
  { field: "topic", weight: 2.5 },
  { field: "eventType", weight: 2 },
  { field: "date", weight: 1.5 },
  { field: "audience", weight: 1 },
  { field: "mode", weight: 1 },
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((t) => t.length >= 2);
}

/**
 * Weighted keyword search over the stored event rows. Every query token that
 * appears in an event adds weight by field; events must match at least half of
 * the query tokens (rounded up) so multi-word queries stay precise. Ties break
 * by most recent date, then participants.
 */
export function searchEvents<T extends EventRecord>(events: T[], query: string): T[] {
  const qTokens = [...new Set(tokenize(query))];
  if (qTokens.length === 0) return events;
  const needed = Math.max(1, Math.ceil(qTokens.length / 2));

  const scored: { event: T; score: number }[] = [];
  for (const event of events) {
    let score = 0;
    let matchedTokens = 0;
    for (const token of qTokens) {
      let best = 0;
      for (const { field, weight } of FIELD_WEIGHTS) {
        const value = String(event[field] ?? "").toLowerCase();
        if (!value) continue;
        const words = tokenize(value);
        const hit = words.some((w) => w === token) ? weight : value.includes(token) ? weight * 0.4 : 0;
        if (hit > best) best = hit;
      }
      if (best > 0) {
        matchedTokens += 1;
        score += best;
      }
    }
    if (matchedTokens >= needed) scored.push({ event, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || b.event.date.localeCompare(a.event.date) || b.event.attendees - a.event.attendees)
    .map((s) => s.event);
}
