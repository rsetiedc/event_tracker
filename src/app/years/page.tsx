import PageHero from "@/components/page-hero";
import YearsDashboard from "@/components/years-dashboard";
import { ErrorBlock } from "@/components/states";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export default function Page() {
  const data = loadDashboard();
  const years = data?.years ?? [];
  const meta =
    data && data.hasData
      ? [
          { label: "Calendar years", value: String(years.length) },
          { label: "Events on file", value: String(data.overview.events) },
          { label: "Participants", value: data.overview.attendees.toLocaleString("en-US") },
        ]
      : undefined;
  return (
    <main id="main">
      <PageHero
        eyebrow="Year-wise analytics"
        title={
          <>
            Every year, <em>its own dashboard.</em>
          </>
        }
        lede="Choose a calendar year to see how that year's events performed — monthly participation, event types, topics, weekday or weekend and online or offline — then compare it with every other year."
        meta={meta}
      />
      {data ? (
        <YearsDashboard data={data} />
      ) : (
        <section className="band band--flush-top">
          <div className="shell">
            <ErrorBlock body="The yearly view could not reach the database." retryHref="/years" />
          </div>
        </section>
      )}
    </main>
  );
}
