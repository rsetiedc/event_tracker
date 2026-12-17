import type { ReactNode } from "react";
import { IconRefresh } from "./icons";

export function EmptyBlock({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-panel">
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

export function LoadingDeck({ label = "Loading dashboard" }: { label?: string }) {
  return (
    <section className="band" aria-label={label} aria-busy="true">
      <div className="shell" style={{ display: "grid", gap: "var(--s5)" }}>
        <div className="skeleton" style={{ height: 88, width: "100%" }} />
        <div className="skeleton" style={{ height: 14, width: "38%" }} />
        <div className="skeleton" style={{ height: 160, width: "100%" }} />
      </div>
    </section>
  );
}

export function ErrorBlock({
  title = "The deck could not reach its data",
  body,
  retryHref,
}: {
  title?: string;
  body: string;
  retryHref: string;
}) {
  return (
    <EmptyBlock
      title={title}
      body={body}
      action={
        <a href={retryHref} className="btn btn--primary btn--pill">
          <IconRefresh size={15} />
          Try again
        </a>
      }
    />
  );
}
