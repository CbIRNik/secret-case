import { useEffect, useMemo, useState } from "react";
import { Panel } from "../components/Panel";
import { EmptyState, MetricCard, PageHeader, StatusBadge } from "../components/ui";
import { adminApi } from "../lib/api";
import type {
  AdminExperimentReportResponse,
  AdminExperimentsResponse,
} from "../lib/contracts";

const emptyExperiments: AdminExperimentsResponse = {
  items: [],
  total: 0,
};

type ExperimentAction = "start" | "pause" | "resume" | "close";

const futureIntegrations = [
  {
    key: "analytics-export",
    name: "Analytics export",
    description: "Send AB outcomes to BI tools.",
  },
  {
    key: "remote-config",
    name: "Remote config sync",
    description: "Centralize feature flag and rollout settings.",
  },
];

function getPrimaryAction(status: string): ExperimentAction | null {
  if (status === "DRAFT") {
    return "start";
  }
  if (status === "RUNNING") {
    return "pause";
  }
  if (status === "PAUSED") {
    return "resume";
  }
  return null;
}

export function IntegrationsPage() {
  const [data, setData] = useState<AdminExperimentsResponse>(emptyExperiments);
  const [report, setReport] = useState<AdminExperimentReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [actingOnId, setActingOnId] = useState<string | null>(null);
  const [reportLoadingId, setReportLoadingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    key: "",
    name: "",
    flagKey: "",
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.experiments({}));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load integrations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createExperiment() {
    setCreating(true);
    setError(null);
    try {
      await adminApi.createExperiment({
        key: form.key,
        name: form.name,
        flagKey: form.flagKey,
        trafficBp: 10000,
        variants: [
          { name: "control", value: "default", weightBp: 5000, isControl: true },
          { name: "treatment", value: "variant", weightBp: 5000, isControl: false },
        ],
      });
      setForm({ key: "", name: "", flagKey: "" });
      await load();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Failed to create AB test");
    } finally {
      setCreating(false);
    }
  }

  async function runAction(id: string, action: ExperimentAction) {
    setActingOnId(id);
    setError(null);
    try {
      await adminApi.experimentAction(id, action);
      await load();
      if (report?.experimentId === id) {
        setReport(await adminApi.experimentReport(id));
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed");
    } finally {
      setActingOnId(null);
    }
  }

  async function loadReport(id: string) {
    setReportLoadingId(id);
    setError(null);
    try {
      setReport(await adminApi.experimentReport(id));
    } catch (reportError) {
      setError(reportError instanceof Error ? reportError.message : "Failed to load report");
    } finally {
      setReportLoadingId(null);
    }
  }

  const counters = useMemo(() => {
    const stats = { running: 0, paused: 0, draft: 0, closed: 0 };
    for (const item of data.items) {
      const key = item.status.toLowerCase() as keyof typeof stats;
      if (key in stats) {
        stats[key] += 1;
      }
    }
    return stats;
  }, [data.items]);

  const abIntegrationStatus = counters.running > 0 ? "active" : "ready";

  return (
    <div className="page-stack">
      <PageHeader
        title="Integrations"
        subtitle="AB testing is active here. Other integrations can be added below."
        action={<button onClick={() => void load()} disabled={loading}>Refresh</button>}
      />

      {error ? <p className="error-banner">{error}</p> : null}

      <Panel title="Integration catalog" subtitle="Current and upcoming integration points.">
        <div className="integration-grid">
          <article className="integration-card">
            <div>
              <strong>AB testing platform</strong>
              <p className="muted-text">Create and control experiments in one place.</p>
            </div>
            <StatusBadge status={abIntegrationStatus} />
          </article>

          {futureIntegrations.map((integration) => (
            <article className="integration-card" key={integration.key}>
              <div>
                <strong>{integration.name}</strong>
                <p className="muted-text">{integration.description}</p>
              </div>
              <StatusBadge status="planned" />
            </article>
          ))}
        </div>
      </Panel>

      <Panel title="AB tests at a glance" subtitle="Only key lifecycle numbers.">
        <div className="metrics-grid compact">
          <MetricCard label="Running" value={counters.running} tone="success" />
          <MetricCard label="Paused" value={counters.paused} tone="warning" />
          <MetricCard label="Draft" value={counters.draft} />
          <MetricCard label="Closed" value={counters.closed} />
        </div>
      </Panel>

      <Panel title="Create AB test" subtitle="Three fields, defaults for everything else.">
        <div className="form-grid">
          <input
            placeholder="Name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <input
            placeholder="Experiment key"
            value={form.key}
            onChange={(event) => setForm({ ...form, key: event.target.value })}
          />
          <input
            placeholder="Flag key"
            value={form.flagKey}
            onChange={(event) => setForm({ ...form, flagKey: event.target.value })}
          />
        </div>
        <div className="toolbar">
          <button onClick={() => void createExperiment()} disabled={creating || !form.key || !form.name || !form.flagKey}>
            {creating ? "Creating…" : "Create AB test"}
          </button>
        </div>
      </Panel>

      <Panel title="AB controls" subtitle="One primary action per test.">
        {loading ? <EmptyState text="Loading AB tests…" /> : null}
        {!loading && data.items.length === 0 ? <EmptyState text="No AB tests yet." /> : null}

        {data.items.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>Test</th>
                <th>Status</th>
                <th>Action</th>
                <th>Insights</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((experiment) => {
                const primaryAction = getPrimaryAction(experiment.status);
                const isBusy = actingOnId === experiment.id;
                const loadingReport = reportLoadingId === experiment.id;
                return (
                  <tr key={experiment.id}>
                    <td>
                      <strong>{experiment.name}</strong>
                      <div className="muted-text">{experiment.key}</div>
                    </td>
                    <td><StatusBadge status={experiment.status} /></td>
                    <td>
                      <div className="row-actions">
                        {primaryAction ? (
                          <button onClick={() => void runAction(experiment.id, primaryAction)} disabled={isBusy}>
                            {isBusy ? "Working…" : primaryAction}
                          </button>
                        ) : null}
                        {(experiment.status === "RUNNING" || experiment.status === "PAUSED") ? (
                          <button onClick={() => void runAction(experiment.id, "close")} disabled={isBusy}>
                            {isBusy ? "Working…" : "close"}
                          </button>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <button onClick={() => void loadReport(experiment.id)} disabled={loadingReport}>
                        {loadingReport ? "Loading…" : "view report"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </Panel>

      {report ? (
        <Panel title="Selected AB report" subtitle={`Experiment ${report.experimentId}`}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Variant</th>
                <th>Users</th>
                <th>Conversion</th>
              </tr>
            </thead>
            <tbody>
              {report.variants.map((variant) => (
                <tr key={variant.name}>
                  <td>{variant.name}{variant.isControl ? " (control)" : ""}</td>
                  <td>{variant.users}</td>
                  <td>{(variant.conversionRate * 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </div>
  );
}
