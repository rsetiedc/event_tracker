import type { ReactNode } from "react";

export default function PageHero({
  eyebrow,
  title,
  lede,
  children,
  meta,
}: {
  eyebrow: string;
  title: ReactNode;
  lede?: string;
  children?: ReactNode;
  meta?: { label: string; value: string }[];
}) {
  return (
    <section className="page-hero">
      <div className="page-hero__glow" aria-hidden="true" />
      <div className="shell page-hero__inner">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {lede ? <p className="page-hero__lede">{lede}</p> : null}
        {children ? <div className="page-hero__actions">{children}</div> : null}
        {meta && meta.length > 0 ? (
          <dl className="page-hero__meta">
            {meta.map((m) => (
              <div key={m.label}>
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
