import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const PORT = 4317;
const BASE = `http://127.0.0.1:${PORT}`;
let server;

async function waitForReady(deadlineMs = 60000) {
  const until = Date.now() + deadlineMs;
  while (Date.now() < until) {
    try {
      const res = await fetch(`${BASE}/api/dashboard`);
      if (res.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error("dev server did not become ready");
}

before(async () => {
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "dev", "-p", String(PORT), "-H", "127.0.0.1"],
    { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: "ignore" },
  );
  await waitForReady();
});

after(() => {
  if (server && !server.killed) server.kill("SIGTERM");
});

test("all pages and API routes answer 200", async () => {
  const routes = [
    "/",
    "/factors",
    "/planner",
    "/data",
    "/ledger",
    "/method",
    "/reports",
    "/years",
    "/sources",
    "/api/dashboard",
    "/api/events",
    "/api/uploads",
    "/api/workbook",
  ];
  for (const route of routes) {
    const res = await fetch(`${BASE}${route}`);
    assert.equal(res.status, 200, `${route} should answer 200`);
  }
});

test("dashboard totals are derived from stored event rows", async () => {
  const dash = await (await fetch(`${BASE}/api/dashboard`)).json();
  const events = await (await fetch(`${BASE}/api/events`)).json();
  assert.equal(dash.hasData, true);
  assert.equal(dash.overview.events, events.events.length);
  const sum = events.events.reduce((total, e) => total + e.attendees, 0);
  assert.equal(dash.overview.attendees, sum);
  const yearlySum = dash.yearly.reduce((total, y) => total + y.attendees, 0);
  assert.equal(yearlySum, sum);
});

test("uploaded file names are exposed by the uploads API and sources page", async () => {
  const uploads = await (await fetch(`${BASE}/api/uploads`)).json();
  assert.ok(Array.isArray(uploads) && uploads.length > 0);
  const name = uploads[0].filename;
  assert.ok(name && name.length > 0);
  const sourcesHtml = await (await fetch(`${BASE}/sources`)).text();
  assert.ok(sourcesHtml.includes("Uploaded file name"));
  assert.ok(sourcesHtml.includes(name));
  const dataHtml = await (await fetch(`${BASE}/data`)).text();
  assert.ok(dataHtml.includes(name));
});

test("years page has a main landmark and the yearly breakdown", async () => {
  const html = await (await fetch(`${BASE}/years`)).text();
  assert.ok(html.includes('id="main"'));
  assert.ok(html.includes("Every year"));
});
