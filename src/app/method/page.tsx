import Link from "next/link";
import PageHero from "@/components/page-hero";
import { IconArrowRight, IconUpload } from "@/components/icons";

export const metadata = {
  title: "Method — Signal Deck",
  description: "How Signal Deck counts participants, flags trend shifts and weights a forecast from uploaded event sheets.",
};

const FACTORS = [
  {
    n: "01",
    name: "Event type",
    detail: "Workshop, hackathon, talk, show and any other type present in your sheets.",
    why: "A hands-on workshop asks for hours of attention; a talk asks for one. Their participant profiles differ even with the same audience.",
  },
  {
    n: "02",
    name: "Timing",
    detail: "Weekday or weekend, derived from each event's date.",
    why: "The planner learns the size of any weekday/weekend difference from your own events instead of assuming weekends always win.",
  },
  {
    n: "03",
    name: "Mode",
    detail: "Online, offline or hybrid as recorded on the sheet.",
    why: "Online and offline events draw different headcounts. Because the sheet has no registrations column, mode is compared on participants per event, never on show-up rate.",
  },
  {
    n: "04",
    name: "Audience",
    detail: "Students, developers, founders or whichever groups your sheets describe.",
    why: "The sheet's rows are grouped by the audience value recorded. If every row says the same thing, the deck says so and treats audience as having no signal.",
  },
  {
    n: "05",
    name: "Topic",
    detail: "Frontend, GenAI, entrepreneurship and the rest of your subject mix.",
    why: "Topics have seasons. A topic's latest-year average is compared with its earlier baseline, so a fading topic is flagged before it drags a schedule down.",
  },
];

export default function MethodPage() {
  return (
    <main id="main">
      <PageHero
        eyebrow="Method"
        title={
          <>
            How the forecast <span className="accent">earns its confidence.</span>
          </>
        }
        lede="Signal Deck counts participants exactly as the uploaded event sheet records them. It never invents a registration count or a show-up rate. Instead it separates participants per event into five factors, checks which ones are shifting, and weights recent events more heavily than old ones."
      >
        <Link href="/planner" className="btn btn--primary btn--pill">
          Try the planner <IconArrowRight size={15} />
        </Link>
        <Link href="/data" className="btn btn--ghost btn--pill">
          <IconUpload size={15} />
          Upload a sheet
        </Link>
      </PageHero>

      <section className="band band--flush-top">
        <div className="shell">
          <div className="method-lead">
            <span className="eyebrow">01 · What is measured</span>
            <h2>Participants per event — the one number the sheet actually holds.</h2>
            <p>
              The uploaded event sheets record a participant count per event, not registrations. So the headline metric
              is the average participant count per event, with the median beside it so a single giant event cannot
              hide a typical small room. A show-up rate (participants ÷ registrations) appears only for rows where a
              sheet actually includes a registrations column; otherwise no rate is shown at all.
            </p>
          </div>
          <div className="factor-stack">
            {FACTORS.map((f) => (
              <article key={f.n} className="factor-row">
                <span className="factor-row__n">{f.n}</span>
                <div className="factor-row__head">
                  <h3>{f.name}</h3>
                  <p className="factor-row__detail">{f.detail}</p>
                </div>
                <p className="factor-row__why">{f.why}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="band band--alt">
        <div className="shell">
          <div className="method-lead">
            <span className="eyebrow">02 · Trend flags</span>
            <h2>Past participation does not guarantee future participation.</h2>
            <p>
              The data is split by calendar year: the latest year on file is compared with every earlier year as the
              baseline. A factor value is flagged when its average participants per event changes by at least 20% and
              at least 5 participants, with at least 2 events on each side.
            </p>
          </div>
          <div className="method-grid">
            <article className="method-card">
              <span className="method-card__kicker">Rising / falling</span>
              <h3>±20% and ±5 participants against the earlier baseline.</h3>
              <p>
                A topic surging or fading shows up as its own card with both averages, both event counts and the change
                in participants per event. Flags need enough events in the latest year to count, so one odd night
                cannot raise an alarm.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Emerging</span>
              <h3>A value with no earlier history yet.</h3>
              <p>
                When a topic appears only in the latest year, it is compared with the overall older average and marked
                emerging rather than rising — useful for spotting a new format early.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Momentum chart</span>
              <h3>Average participants per event, year by year.</h3>
              <p>
                The curve tells you whether a lift is broad and sustained or carried by a single large event. Use the
                median on the Years page before quoting a headline shift, and upload each year's sheet to extend it.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="shell">
          <div className="method-lead">
            <span className="eyebrow">03 · Recommendations & the forecast</span>
            <h2>Five effects, age-weighted, then damped.</h2>
            <p>
              The planner combines the five chosen factor values instead of looking up one historical bucket. Thin
              samples are pulled toward the overall average, recent events count for more, and type/topic momentum
              nudges the result toward what is working now. Recommendations on the home page use the same data: each
              one states its metric, sample size and confidence.
            </p>
          </div>
          <div className="method-grid">
            <article className="method-card">
              <span className="method-card__kicker">Age weighting</span>
              <h3>Recent events carry more weight.</h3>
              <p>
                Event weights halve roughly every year from the latest year on file, so a three-year-old boom does not
                dominate today's expectation.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Shrinkage</span>
              <h3>Small samples are pulled to the mean.</h3>
              <p>
                A factor value with only one or two events is blended toward the overall average participants per
                event. It still informs the forecast, but it cannot swing it wildly.
              </p>
            </article>
            <article className="method-card">
              <span className="method-card__kicker">Momentum + range</span>
              <h3>A nudge for what is hot, and a range for uncertainty.</h3>
              <p>
                Recent type and topic shifts are applied at reduced strength, and the prediction is returned in
                participants per event with a low–high range and a confidence label based on the evidence behind it.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="shell cta-band__inner">
          <span className="eyebrow">04 · Your data stays yours</span>
          <h2>Rows stay on this server.</h2>
          <p>
            Uploads are parsed in memory, stored in a local SQLite database and never sent to a third party. Remove a
            sheet on the Data page and every total recomputes without it.
          </p>
          <div className="cta-band__actions">
            <Link href="/data" className="btn btn--primary btn--pill">
              <IconUpload size={15} />
              Upload event sheet
            </Link>
            <Link href="/factors" className="btn btn--ghost btn--pill">
              See the factors <IconArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
