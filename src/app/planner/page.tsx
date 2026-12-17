import Link from "next/link";
import ForecastConsole from "@/components/forecast-console";
import PageHero from "@/components/page-hero";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { IconArrowRight, IconUpload } from "@/components/icons";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export default function PlannerPage() {
  const data = loadDashboard();
  const hasData = Boolean(data?.hasData);

  return (
    <main id="main">
      <PageHero
        eyebrow="Planner"
        title={
          <>
            Plan the next event against <span className="accent">your own history.</span>
          </>
        }
        lede="Set the five factors for a planned event. Signal Deck returns expected participants per event, a likely headcount range and each factor's contribution — learned only from the event sheets you uploaded, with no registration guesswork."
        meta={
          data && hasData
            ? [
                { label: "Model", value: "5 factors · age-weighted" },
                { label: "Momentum", value: "type + topic, damped" },
                { label: "Reference date", value: data.referenceDate ?? "—" },
              ]
            : undefined
        }
      />

      <section className="band band--flush-top">
        <div className="shell">
          {data && hasData ? (
            <ForecastConsole data={data} />
          ) : data ? (
            <EmptyBlock
              title="Forecast unlocks after the first upload"
              body="The planner learns only from your sheets. Upload yearly event sheets and come back to test a weekend GenAI workshop."
              action={
                <Link href="/data" className="btn btn--primary btn--pill">
                  <IconUpload size={15} />
                  Go to the Data page
                </Link>
              }
            />
          ) : (
            <ErrorBlock body="The planner could not reach the database." retryHref="/planner" />
          )}
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <div className="method-grid">
            <article className="method-card">
              <span className="method-card__kicker">How to read it</span>
              <h3>The point estimate is the middle, not a promise.</h3>
              <p>
                The range widens when the chosen combination has few matching events or when the latest year is thin.
                Quote the middle in planning, use the low end for catering and the high end for room capacity.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Why timing matters</span>
              <h3>A weekend workshop is not a weekday workshop.</h3>
              <p>
                Workshops reward unhurried time. If the planner has seen weekend GenAI workshops outperform their
                weekday counterparts in your sheets, that lift appears as its own contribution line.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Trends move</span>
              <h3>Past attendance does not guarantee future attendance.</h3>
              <p>
                Recent type and topic momentum is layered on top of the long-run average. A topic that was hot three
                years ago and has cooled since drags the forecast down instead of coasting on its old average.
              </p>
            </article>
          </div>
          <div className="page-next">
            <span className="eyebrow">Next</span>
            <h2>See every event the forecast was built from.</h2>
            <div className="page-next__actions">
              <Link href="/ledger" className="btn btn--primary btn--pill">
                Open the ledger <IconArrowRight size={15} />
              </Link>
              <Link href="/method" className="btn btn--ghost btn--pill">
                Read the method
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
