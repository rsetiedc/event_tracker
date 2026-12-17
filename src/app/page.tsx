import Dashboard from "@/components/dashboard";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export default function Page() {
  return <Dashboard initialData={loadDashboard()} />;
}
