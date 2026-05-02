import { useEffect, useMemo, useState } from "react";
import { Panel } from "../components/Panel";
import { MetricCard, PageHeader, StatusBadge } from "../components/ui";
import { adminApi } from "../lib/api";

type HealthResponse = {
  status: string;
  checks: {
    db: { status: string; message?: string };
    redis: { status: string; message?: string };
  };
  timestamp: string;
};

type LiveResponse = {
  status: string;
  uptimeSec: number;
  timestamp: string;
};

export function ServiceControlPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [live, setLive] = useState<LiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [healthResponse, liveResponse] = await Promise.all([
        adminApi.health(),
        adminApi.healthLive(),
      ]);
      setHealth(healthResponse);
      setLive(liveResponse);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load service control");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const statuses = useMemo(() => {
    return [
      { label: "API readiness", status: health?.status ?? "unknown", details: health?.timestamp },
      { label: "Database", status: health?.checks.db.status ?? "unknown", details: health?.checks.db.message },
      { label: "Redis", status: health?.checks.redis.status ?? "unknown", details: health?.checks.redis.message },
      { label: "API liveness", status: live?.status ?? "unknown", details: live ? `Uptime ${live.uptimeSec}s` : "No data" },
    ];
  }, [health, live]);

  return (
    <div className="page-stack">
      <PageHeader
        title="Service control"
        subtitle="Health board for quick go/no-go checks."
        action={<button onClick={() => void load()} disabled={loading}>Refresh</button>}
      />

      {error ? <p className="error-banner">{error}</p> : null}

      <Panel title="Current status" subtitle="Everything important on one screen.">
        <div className="service-grid">
          {statuses.map((service) => (
            <article className="service-card" key={service.label}>
              <span>{service.label}</span>
              <StatusBadge status={service.status} />
              <small>{service.details ?? "No details"}</small>
            </article>
          ))}
        </div>
      </Panel>

      <Panel title="Fast metrics" subtitle="Critical runtime counters.">
        <div className="metrics-grid compact">
          <MetricCard label="Readiness" value={health?.status ?? "unknown"} />
          <MetricCard label="Liveness" value={live?.status ?? "unknown"} />
          <MetricCard label="DB" value={health?.checks.db.status ?? "unknown"} />
          <MetricCard label="Redis" value={health?.checks.redis.status ?? "unknown"} />
        </div>
      </Panel>
    </div>
  );
}
