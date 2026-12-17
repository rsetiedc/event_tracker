import { trendLabel } from "@/lib/format";
import type { TrendStatus } from "@/lib/types";
import { IconTrendDown, IconTrendUp } from "./icons";

export function TrendChip({ trend, deltaPct }: { trend: TrendStatus; deltaPct?: number | null }) {
  const cls =
    trend === "rising" ? "chip--up" : trend === "falling" ? "chip--down" : trend === "emerging" ? "chip--accent" : "chip--neutral";
  return (
    <span className={`chip ${cls}`}>
      {trend === "rising" ? <IconTrendUp size={11} /> : null}
      {trend === "falling" ? <IconTrendDown size={11} /> : null}
      {trendLabel(trend)}
      {deltaPct != null && trend !== "steady" ? <span>{`${deltaPct > 0 ? "+" : "−"}${Math.abs(Math.round(deltaPct * 100))}%`}</span> : null}
    </span>
  );
}

export function SectionHead({
  index,
  kicker,
  title,
  lede,
  meta,
}: {
  index: string;
  kicker: string;
  title: string;
  lede?: string;
  meta?: string;
}) {
  return (
    <div className="section__head">
      <div className="section__title-row">
        <span className="section__index">{index}</span>
        <span className="section__kicker">{kicker}</span>
        <span className="section__rule" aria-hidden="true" />
        {meta ? <span className="section__meta">{meta}</span> : null}
      </div>
      <h2>{title}</h2>
      {lede ? <p className="section__lede">{lede}</p> : null}
    </div>
  );
}
