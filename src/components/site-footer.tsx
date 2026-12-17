import Link from "next/link";
import { SITE_LINKS } from "@/lib/site-links";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="site-footer__grid">
          <div className="site-footer__intro">
            <div className="footer__brand">
              <span className="brand__mark" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              Signal Deck
            </div>
            <p>
              Participant analytics for event teams. Every number comes from the uploaded event sheets: average
              participants per event, trend flags comparing the latest calendar year against earlier sheets, and
              forecasts blending age-weighted averages, shrunk factor effects and type/topic momentum.
            </p>
          </div>
          <div className="site-footer__col">
            <span className="site-footer__heading">Sections</span>
            {SITE_LINKS.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
          </div>
          <div className="site-footer__col">
            <span className="site-footer__heading">Good to know</span>
            <span>Small samples are shrunk toward the overall mean, so one unusual event cannot dominate a forecast.</span>
            <span>Files stay on this server. Storage is SQLite; nothing is sent to a third party.</span>
          </div>
        </div>
        <div className="site-footer__base">
          <span>Signal Deck · Event participation analytics v1</span>
          <span>API · /api/uploads · /api/dashboard · /api/forecast · /api/events · /api/export</span>
        </div>
      </div>
    </footer>
  );
}
