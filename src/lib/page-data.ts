import { buildDashboard } from "./analytics";
import { listEvents, listUploads } from "./repo";
import type { DashboardData } from "./types";

export function loadDashboard(): DashboardData | null {
  try {
    return buildDashboard(listEvents(), listUploads());
  } catch (err) {
    console.error("dashboard load failed", err);
    return null;
  }
}
