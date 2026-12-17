import Link from "next/link";
import Ledger from "@/components/ledger";
import PageHero from "@/components/page-hero";
import { ErrorBlock } from "@/components/states";
import { IconArrowRight } from "@/components/icons";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Event ledger — Signal Deck",
  description: "Filter every uploaded event by type, timing, mode, audience and topic.",
};

export default function LedgerPage() {
  const data = loadDashboard();

  return (
    <main id="main">
      <PageHero
        eyebrow="Event ledger"
        title={
          <>
            Every event <span className="accent">behind the numbers.</span>
          </>
        }
        lede="The ledger is the raw record behind every aggregate. Filter by any factor to sanity-check the numbers before you quote them in a budget meeting."
        meta={
          data
            ? [
                { label: "Events indexed", value: String(data.overview.events) },
                { label: "Sheets on record", value: String(data.uploads.length) },
                { label: "Data window", value: data.overview.from && data.overview.to ? `${data.overview.from} → ${data.overview.to}` : "—" },
              ]
            : undefined
        }
      />

      <section className="band band--flush-top">
        <div className="shell">
          {data ? (
            <Ledger
              factors={
                data.factors ?? {
                  eventType: [],
                  timing: [],
                  mode: [],
                  audience: [],
                  topic: [],
                }
              }
              hasData={Boolean(data.hasData)}
              years={data.years?.map((y) => y.year) ?? []}
            />
          ) : (
            <ErrorBlock body="The ledger could not reach the database." retryHref="/ledger" />
          )}
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <div className="page-next">
            <span className="eyebrow">Next</span>
            <h2>Happy with the raw records? Test your own forecast.</h2>
            <div className="page-next__actions">
              <Link href="/planner" className="btn btn--primary btn--pill">
                Open the planner <IconArrowRight size={15} />
              </Link>
              <Link href="/data" className="btn btn--ghost btn--pill">
                Manage sheets
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
