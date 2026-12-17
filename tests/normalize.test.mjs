import test from "node:test";
import assert from "node:assert/strict";
import {
  detectMapping,
  normalizeEventType,
  normalizeMode,
  normalizeTopic,
  normalizeAudience,
  timingFromDate,
  parseDateValue,
  parseCount,
} from "../src/lib/normalize.ts";
import { int, pct, pp, dateShort, dateStamp, monthRange, trendLabel } from "../src/lib/format.ts";

test("detectMapping maps the IEDC sheet headers without stealing columns", () => {
  const headers = [
    "Sl No",
    "Event Name",
    "Date",
    "Event Type",
    "Mode",
    "Audience",
    "Domain",
    "No of Participants",
    "Registrations",
  ];
  const map = detectMapping(headers);
  assert.equal(map.name, 1);
  assert.equal(map.date, 2);
  assert.equal(map.event_type, 3);
  assert.equal(map.mode, 4);
  assert.equal(map.audience, 5);
  assert.equal(map.topic, 6);
  assert.equal(map.attendees, 7);
  assert.equal(map.registrations, 8);
});

test("detectMapping requires only accepted aliases", () => {
  const map = detectMapping(["Mystery", "Notes"]);
  assert.deepEqual(map, {});
});

test("parseDateValue handles Excel serials, ISO and day-first strings", () => {
  assert.equal(parseDateValue(44000), "2020-06-16");
  assert.equal(parseDateValue("2026-12-02"), "2026-12-02");
  assert.equal(parseDateValue("27/11/21"), "2021-11-27");
  assert.equal(parseDateValue("07/08/2020"), "2020-08-07");
  assert.equal(parseDateValue("14 Aug 2021"), "2021-08-14");
  assert.equal(parseDateValue("Aug 14, 2021"), "2021-08-14");
  assert.equal(parseDateValue("31/02/2024"), null);
  assert.equal(parseDateValue(""), null);
  assert.equal(parseDateValue("not a date"), null);
});

test("parseCount handles numbers, formatted text and descriptive cells", () => {
  assert.equal(parseCount(150), 150);
  assert.equal(parseCount("1,234"), 1234);
  assert.equal(parseCount("216 participants as 36 teams"), 216);
  assert.equal(parseCount(""), null);
  assert.equal(parseCount("n/a"), null);
});

test("normalizers classify the sheet's raw labels", () => {
  assert.equal(normalizeEventType("Hackathon"), "Hackathon");
  assert.equal(normalizeEventType("Workshop"), "Workshop");
  assert.equal(normalizeEventType("TEDx Talk"), "TEDx Talk");
  assert.equal(normalizeEventType(""), "Other");
  assert.equal(normalizeMode("Online"), "Online");
  assert.equal(normalizeTopic(""), "General");
  assert.equal(normalizeAudience(""), "General");
});

test("timingFromDate uses the calendar weekday", () => {
  assert.equal(timingFromDate("2026-12-02"), "Weekday");
  assert.equal(timingFromDate("2026-12-05"), "Weekend");
  assert.equal(timingFromDate("2026-12-06"), "Weekend");
});

test("format helpers render missing values as an em dash", () => {
  assert.equal(int(38814), "38,814");
  assert.equal(int(null), "—");
  assert.equal(pct(0.5), "50%");
  assert.equal(pct(undefined), "—");
  assert.equal(pp(0.2), "+0.2 pp");
  assert.equal(dateShort("2026-03-06"), "6 Mar 2026");
  assert.equal(dateStamp("2026-03-06T09:05:00Z"), "6 Mar 2026 · 09:05 UTC");
  assert.equal(monthRange("2024-02"), "29");
  assert.equal(trendLabel("rising"), "Rising");
  assert.equal(trendLabel("unknown"), "Steady");
});
