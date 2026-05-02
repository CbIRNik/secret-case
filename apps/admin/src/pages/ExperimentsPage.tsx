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

export function ExperimentsPage() {
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [data, setData] = useState<AdminExperimentsResponse>(emptyExperiments);
  const [report, setReport] = useState<AdminExperimentReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    key: "",
    name: "",
    flagKey: "",
    trafficBp: 10000,
    controlValue: "default",
    treatmentValue: "secondary",
  });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.experiments(filters));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load experiments");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [filters.search, filters.status]);

  async function createExperiment() {
    setCreating(true);
    try {
      await adminApi.createExperiment({
        key: form.key,
        name: form.name,
        flagKey: form.flagKey,
        trafficBp: form.trafficBp,
        variants: [
          { name: "control", value: form.controlValue, weightBp: 5000, isControl: true },
          { name: "treatment", value: form.treatmentValue, weightBp: 5000, isControl: false },
        ],
      });

      setForm({
        key: "",
        name: "",
        flagKey: "",
        trafficBp: 10000,
        controlValue: "default",
        treatmentValue: "secondary",
      });
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function runAction(id: string, action: "start" | "pause" | "resume" | "close") {
    await adminApi.experimentAction(id, action);
    await load();
    if (report?.experimentId === id) {
      setReport(await adminApi.experimentReport(id));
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

  return (
    <div className="page-stack">
      <PageHeader
        title="Experiments"
        subtitle="Minimal workflow: create, control status, inspect report."
        action={<button onClick={() => void load()} disabled={loading}>Refresh</button>}
      />

      {error ? <p className="error-banner">{error}</p> : null}

      <Panel title="Status summary" subtitle="Current distribution by lifecycle state.">
        <div className="metrics-grid compact">
          <MetricCard label="Running" value={counters.running} tone="success" />
          <MetricCard label="Paused" value={counters.paused} tone="warning" />
          <MetricCard label="Draft" value={counters.draft} />
          <MetricCard label="Closed" value={counters.closed} />
        </div>
      </Panel>

      <Panel title="Create experiment" subtitle="Only critical fields.">
        <div className="form-grid">
          <input placeholder="Experiment key" value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value })} />
          <input placeholder="Display name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input placeholder="Flag key" value={form.flagKey} onChange={(event) => setForm({ ...form, flagKey: event.target.value })} />
          <input placeholder="Traffic BP" type="number" value={form.trafficBp} onChange={(event) => setForm({ ...form, trafficBp: Number(event.target.value) })} />
          <input placeholder="Control value" value={form.controlValue} onChange={(event) => setForm({ ...form, controlValue: event.target.value })} />
          <input placeholder="Treatment value" value={form.treatmentValue} onChange={(event) => setForm({ ...form, treatmentValue: event.target.value })} />
        </div>
        <div className="toolbar">
          <button onClick={() => void createExperiment()} disabled={creating || !form.key || !form.name || !form.flagKey}>
            {creating ? "Creating…" : "Create"}
          </button>
        </div>
      </Panel>

      <Panel title="Inventory" subtitle="Find and operate experiments.">
        <div className="toolbar toolbar-inline">
          <input placeholder="Search by name or key" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
          <select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
            <option value="">All statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="RUNNING">RUNNING</option>
            <option value="PAUSED">PAUSED</option>
            <option value="CLOSED">CLOSED</option>
          </select>
        </div>

        {loading ? <EmptyState text="Loading experiments…" /> : null}
        {!loading && data.items.length === 0 ? <EmptyState text="No experiments found." /> : null}

        {data.items.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>Experiment</th>
                <th>Flag</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((experiment) => (
                <tr key={experiment.id}>
                  <td>
                    <strong>{experiment.name}</strong>
                    <div className="muted-text">{experiment.key}</div>
                  </td>
                  <td>{experiment.flagKey}</td>
                  <td><StatusBadge status={experiment.status} /></td>
                  <td>
                    <div className="row-actions">
                      {experiment.status === "DRAFT" ? <button onClick={() => void runAction(experiment.id, "start")}>Start</button> : null}
                      {experiment.status === "RUNNING" ? <button onClick={() => void runAction(experiment.id, "pause")}>Pause</button> : null}
                      {experiment.status === "PAUSED" ? <button onClick={() => void runAction(experiment.id, "resume")}>Resume</button> : null}
                      {(experiment.status === "RUNNING" || experiment.status === "PAUSED") ? (
                        <button onClick={() => void runAction(experiment.id, "close")}>Close</button>
                      ) : null}
                      <button onClick={() => void adminApi.experimentReport(experiment.id).then(setReport)}>Report</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Panel>

      {report ? (
        <Panel title="Report" subtitle={`Experiment ${report.experimentId}`}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Variant</th>
                <th>Users</th>
                <th>Conversion</th>
                <th>Avg revenue</th>
              </tr>
            </thead>
            <tbody>
              {report.variants.map((variant) => (
                <tr key={variant.name}>
                  <td>{variant.name}{variant.isControl ? " (control)" : ""}</td>
                  <td>{variant.users}</td>
                  <td>{(variant.conversionRate * 100).toFixed(2)}%</td>
                  <td>{variant.avgRevenueBerries}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
    </div>
  );
}
