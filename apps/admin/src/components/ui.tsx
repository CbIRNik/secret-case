import type { ReactNode } from "react";

export function PageHeader(props: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{props.title}</h1>
        <p>{props.subtitle}</p>
      </div>
      {props.action ? <div>{props.action}</div> : null}
    </header>
  );
}

export function MetricCard(props: { label: string; value: ReactNode; tone?: "default" | "success" | "warning" }) {
  return (
    <article className={`metric-card${props.tone ? ` metric-card-${props.tone}` : ""}`}>
      <span>{props.label}</span>
      <strong>{props.value}</strong>
    </article>
  );
}

export function StatusBadge(props: { status: string }) {
  const normalized = props.status.toLowerCase();
  const tone = normalized === "ok" || normalized === "healthy" || normalized === "active" || normalized === "running"
    ? "ok"
    : normalized === "blocked" || normalized === "fail" || normalized === "error"
      ? "danger"
      : normalized === "paused" || normalized === "draft"
        ? "warn"
        : "neutral";

  return <span className={`status-badge status-badge-${tone}`}>{props.status}</span>;
}

export function EmptyState(props: { text: string }) {
  return <p className="empty-state">{props.text}</p>;
}
