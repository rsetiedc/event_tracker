import Link from "next/link";
import FactorExplorer from "@/components/factor-explorer";
import PageHero from "@/components/page-hero";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { IconArrowRight, IconUpload } from "@/components/icons";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export default function FactorsPage() {
  const data = loadDashboard();
  const hasData = Boolean(data?.hasData);

  return (
    <main id="main">
      <PageHero
        eyebrow="Factor explorer"
        title={
          <>
            Five factors, <span className="accent">real headcounts.</span>
          </>
        }
        lede="Average participants per event for every factor value across your uploaded sheets — with the median beside it and the trend against earlier years. No attendance-rate percentage, because your sheet records participants, not registrations."
        meta={
          data && hasData
            ? [
                { label: "Events indexed", value: String(data.overview.events) },
                { label: "Factor values", value: String(Object.values(data.factors).reduce((s, list) => s + list.length, 0)) },
                { label: "Trend rule", value: "±20% & ±5 participants · latest year vs earlier" },
              ]
            : undefined
        }
      />

      <section className="band band--flush-top">
        <div className="shell">
          {data && hasData ? (
            <FactorExplorer data={data} />
          ) : data ? (
            <EmptyBlock
              title="The factor explorer needs records"
              body="Upload a sheet and this panel ranks event type, timing, mode, audience and topic by average participants per event."
              action={
                <Link href="/data" className="btn btn--primary btn--pill">
                  <IconUpload size={15} />
                  Go to the Data page
                </Link>
              }
            />
          ) : (
            <ErrorBlock body="The factor explorer could not reach the database." retryHref="/factors" />
          )}
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <div className="method-grid">
            <article className="method-card">
              <span className="method-card__kicker">Average and median together</span>
              <h3>One giant event cannot hide a small typical room.</h3>
              <p>
                The bar is average participants per event; the tick is the median. When they sit far apart, a single
                large event is carrying the average — check the event ledger before quoting the number.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Thin samples</span>
              <h3>Small cells wear their sample size.</h3>
              <p>
                Every value shows its event count. When a value rests on one or two events, the planner shrinks its
                effect toward the overall average instead of trusting it outright, and trends need two events on each
                side.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Next step</span>
              <h3>Turn a factor into a forecast.</h3>
              <p>
                Once you know which factor values lift participation, set them together in the planner and see the
                combined prediction with a range.
              </p>
              <Link href="/planner" className="text-link">
                Open the planner <IconArrowRight size={14} />
              </Link>
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
