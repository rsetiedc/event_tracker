import Link from "next/link";
import DataWorkspace from "@/components/data-workspace";
import PageHero from "@/components/page-hero";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { IconArrowRight, IconUpload } from "@/components/icons";
import { loadDashboard } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export default function DataPage() {
  const data = loadDashboard();

  return (
    <main id="main">
      <PageHero
        eyebrow="Source sheets"
        title={
          <>
            Upload an event sheet. <span className="accent">The deck recomputes.</span>
          </>
        }
        lede="Drop in the yearly event sheet your team already keeps. Rows are validated, normalised and stored; every number on the overview, factor explorer and planner refreshes from the database as soon as each upload finishes."
        meta={
          data
            ? [
                { label: "Sheets on record", value: String(data.uploads.length) },
                { label: "Rows indexed", value: String(data.uploads.reduce((s, u) => s + u.rowCount, 0)) },
                { label: "Forecast status", value: data.hasData ? "Ready" : "Waiting for rows" },
              ]
            : undefined
        }
      >
        <a href="/api/workbook" className="btn btn--primary btn--pill">
          <IconUpload size={15} />
          Download blank template
        </a>
        <Link href="/sources" className="btn btn--ghost btn--pill">
          View uploaded fields &amp; source trail <IconArrowRight size={15} />
        </Link>
      </PageHero>

      <section className="band band--flush-top">
        <div className="shell">
          {data ? (
            <DataWorkspace uploads={data.uploads} hasData={data.hasData} />
          ) : (
            <ErrorBlock body="The upload desk could not reach the database." retryHref="/data" />
          )}
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <div className="method-grid">
            <article className="method-card">
              <span className="method-card__kicker">Accepted files</span>
              <h3>.xlsx, .csv and .tsv, up to 10 MB.</h3>
              <p>
                Legacy .xls files should be re-saved as .xlsx first. Every worksheet in a workbook is read —
                one tab per year works — and column headers are matched case-insensitively on each tab.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Required columns</span>
              <h3>Date and participants, at minimum.</h3>
              <p>
                Event type, mode, audience and topic are recognised when present — including the IEDC sheet's own
                headers (Domain of the Event, Type of the Event, Mode of event, No. of Participants). Registrations
                are optional: without that column, the dashboard shows participants per event and no show-up rate.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Reversible</span>
              <h3>Remove a sheet and the totals follow.</h3>
              <p>
                Every upload is listed with its row count and status. Deleting one removes its rows and recomputes the
                overview, flags, explorer and planner.
              </p>
            </article>
          </div>
          {data && !data.hasData ? (
            <div style={{ marginTop: "var(--s6)" }}>
              <EmptyBlock
                title="The database is empty"
                body="The dashboard has no records until you upload your first yearly event sheet above. Download the blank template if you need the column headers."
              />
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
