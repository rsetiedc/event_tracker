import PageHero from "@/components/page-hero";
import ReportsView from "@/components/reports-view";
import { ErrorBlock } from "@/components/states";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Reports — Signal Deck",
  description: "Annual summaries, data-quality audit and CSV exports built from the uploaded event sheets.",
};

export default function ReportsPage() {
  const data = loadDashboard();
  const hasData = Boolean(data?.hasData);
  return (
    <main id="main">
      <PageHero
        eyebrow="Reports & documentation"
        title={
          <>
            Hand over the year, <span className="accent">already written.</span>
          </>
        }
        lede="Ready-to-copy annual summaries, a sheet quality audit and CSV exports for the documentation team — every line generated from the event sheets you uploaded."
        meta={
          data && hasData
            ? [
                { label: "Rows on file", value: String(data.quality.rows) },
                { label: "Source sheets", value: String(data.quality.uploads) },
                { label: "Years covered", value: data.quality.years.join(" · ") },
              ]
            : undefined
        }
      />
      {!data ? (
        <section className="band band--flush-top">
          <div className="shell">
            <ErrorBlock body="The reports could not reach the database." retryHref="/reports" />
          </div>
        </section>
      ) : (
        <ReportsView data={data} />
      )}
    </main>
  );
}
