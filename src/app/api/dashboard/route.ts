import { NextResponse } from "next/server";
import { buildDashboard } from "@/lib/analytics";
import { listEvents, listUploads } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  try {
    const data = buildDashboard(listEvents(), listUploads());
    return NextResponse.json(data);
  } catch (err) {
    console.error("dashboard failed", err);
    return NextResponse.json({ error: "Could not load the dashboard data." }, { status: 500 });
  }
}
