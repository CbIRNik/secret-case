import { useEffect, useState } from "react";
import { Panel } from "../components/Panel";
import { EmptyState, MetricCard, PageHeader, StatusBadge } from "../components/ui";
import { adminApi } from "../lib/api";
import type { AdminAntiFraudSignalsResponse } from "../lib/contracts";

const emptySignals: AdminAntiFraudSignalsResponse = {
  recent: [],
  manualReview: [],
  thresholds: {
    manualReview: 60,
    reject: 80,
    autoBlock: 90,
  },
};

export function AntiFraudPage() {
  const [data, setData] = useState<AdminAntiFraudSignalsResponse>(emptySignals);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setData(await adminApi.antiFraudSignals());
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="page-stack">
      <PageHeader
        title="Anti-fraud"
        subtitle="Manual review queue and recent decisions in one place."
        action={<button onClick={() => void load()} disabled={loading}>Refresh</button>}
      />

      <Panel title="Risk thresholds" subtitle="Current engine cutoffs.">
        <div className="metrics-grid compact">
          <MetricCard label="Manual review" value={data.thresholds.manualReview} tone="warning" />
          <MetricCard label="Reject" value={data.thresholds.reject} tone="warning" />
          <MetricCard label="Auto-block" value={data.thresholds.autoBlock} tone="warning" />
          <MetricCard label="Queue size" value={data.manualReview.length} />
        </div>
      </Panel>

      <Panel title="Manual review queue" subtitle="Highest priority cases first.">
        {data.manualReview.length === 0 ? <EmptyState text="No users in manual review queue." /> : null}
        {data.manualReview.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Action</th>
                <th>Risk</th>
                <th>Reason</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {data.manualReview.map((row) => (
                <tr key={`${row.id}-manual`}>
                  <td>{row.user?.email ?? row.userId}</td>
                  <td>{row.action}</td>
                  <td>{row.riskScore}</td>
                  <td>{row.reason}</td>
                  <td>{new Date(row.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Panel>

      <Panel title="Recent decisions" subtitle="Latest anti-fraud outcomes.">
        {data.recent.length === 0 ? <EmptyState text="No recent decisions." /> : null}
        {data.recent.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Decision</th>
                <th>Risk</th>
                <th>Geo/IP</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {data.recent.map((row) => (
                <tr key={row.id}>
                  <td>{row.user?.email ?? row.userId}</td>
                  <td><StatusBadge status={row.allowed ? "allow" : "reject"} /></td>
                  <td>{row.riskScore}</td>
                  <td>{row.country ?? "—"} / {row.ipAddress ?? "—"}</td>
                  <td>{new Date(row.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Panel>
    </div>
  );
}
