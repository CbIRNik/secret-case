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

export function ServicesPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [live, setLive] = useState<LiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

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
      setError(loadError instanceof Error ? loadError.message : "Failed to load service health");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!autoRefresh) {
      return;
    }

    const interval = window.setInterval(() => {
      void load();
    }, 30_000);

    return () => {
      window.clearInterval(interval);
    };
  }, [autoRefresh]);

  const dependencies = useMemo(() => {
    return [
      { label: "Readiness", status: health?.status ?? "unknown", details: health?.timestamp },
      { label: "Database", status: health?.checks.db.status ?? "unknown", details: health?.checks.db.message },
      { label: "Redis", status: health?.checks.redis.status ?? "unknown", details: health?.checks.redis.message },
      { label: "Liveness", status: live?.status ?? "unknown", details: live ? `Uptime ${live.uptimeSec}s` : undefined },
    ];
  }, [health, live]);

  return (
    <div className="page-stack">
      <PageHeader
        title="Services"
        subtitle="Health status for API and dependencies."
        action={(
          <div className="toolbar toolbar-inline">
            <button onClick={() => setAutoRefresh((current) => !current)}>
              Auto-refresh: {autoRefresh ? "on" : "off"}
            </button>
            <button onClick={() => void load()} disabled={loading}>Refresh</button>
          </div>
        )}
      />

      {error ? <p className="error-banner">{error}</p> : null}

      <Panel title="Service map" subtitle="Simple status board for incident response.">
        <div className="service-grid">
          {dependencies.map((dependency) => (
            <article className="service-card" key={dependency.label}>
              <span>{dependency.label}</span>
              <StatusBadge status={dependency.status} />
              <small>{dependency.details ?? "No details"}</small>
            </article>
          ))}
        </div>
      </Panel>

      <Panel title="Key runtime metrics" subtitle="Keep these values within expected ranges.">
        <div className="metrics-grid compact">
          <MetricCard label="API status" value={health?.status ?? "unknown"} />
          <MetricCard label="Uptime (sec)" value={live?.uptimeSec ?? "—"} />
          <MetricCard label="Database" value={health?.checks.db.status ?? "unknown"} />
          <MetricCard label="Redis" value={health?.checks.redis.status ?? "unknown"} />
        </div>
      </Panel>
    </div>
  );
}
