import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Panel } from "../components/Panel";
import { EmptyState, MetricCard, PageHeader } from "../components/ui";
import { adminApi } from "../lib/api";
import type { AdminDashboardResponse } from "../lib/contracts";

const emptyDashboard: AdminDashboardResponse = {
  totalUsers: 0,
  activeUsers: 0,
  blockedUsers: 0,
  spinsToday: 0,
  revenueTodayBerries: 0,
  walletBalanceBerries: 0,
  walletHoldBerries: 0,
  last7Days: [],
};

export function DashboardPage() {
  const [data, setData] = useState<AdminDashboardResponse>(emptyDashboard);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.dashboard());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const sevenDaySummary = useMemo(() => {
    const totals = data.last7Days.reduce(
      (acc, day) => {
        acc.spins += day.spins;
        acc.revenue += day.revenueBerries;
        return acc;
      },
      { spins: 0, revenue: 0 },
    );

    return {
      spins: totals.spins,
      revenue: totals.revenue,
      avgRevenuePerSpin: totals.spins > 0 ? (totals.revenue / totals.spins).toFixed(2) : "0.00",
    };
  }, [data.last7Days]);

  return (
    <div className="page-stack">
      <PageHeader
        title="Overview"
        subtitle="Critical platform indicators and direct paths to response actions."
        action={<button onClick={() => void load()} disabled={loading}>Refresh</button>}
      />

      {error ? <p className="error-banner">{error}</p> : null}

      <Panel title="Live snapshot" subtitle="What needs attention right now.">
        <div className="metrics-grid">
          <MetricCard label="Active users" value={data.activeUsers} tone="success" />
          <MetricCard label="Blocked users" value={data.blockedUsers} tone="warning" />
          <MetricCard label="Spins today" value={data.spinsToday} />
          <MetricCard label="Revenue today" value={`${data.revenueTodayBerries} berries`} />
        </div>
      </Panel>

      <Panel title="7-day trend" subtitle="Short horizon for operations decisions.">
        {data.last7Days.length === 0 ? (
          <EmptyState text="No trend data yet." />
        ) : (
          <>
            <div className="metrics-grid compact">
              <MetricCard label="Spins (7d)" value={sevenDaySummary.spins} />
              <MetricCard label="Revenue (7d)" value={`${sevenDaySummary.revenue} berries`} />
              <MetricCard label="Avg revenue / spin" value={sevenDaySummary.avgRevenuePerSpin} />
              <MetricCard label="Wallet hold" value={`${data.walletHoldBerries} berries`} />
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Spins</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.last7Days.map((row) => (
                  <tr key={row.date}>
                    <td>{row.date}</td>
                    <td>{row.spins}</td>
                    <td>{row.revenueBerries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Panel>

      <Panel title="Priority actions" subtitle="Jump directly to critical admin workflows.">
        <div className="quick-links-grid">
          <Link className="quick-link-card" to="/anti-fraud">
            <strong>Review anti-fraud queue</strong>
            <span>Validate risky actions and user safety posture.</span>
          </Link>
          <Link className="quick-link-card" to="/experiments">
            <strong>Manage experiments</strong>
            <span>Start, pause, or close active experiments.</span>
          </Link>
          <Link className="quick-link-card" to="/settings">
            <strong>Check service health</strong>
            <span>Confirm API, database, and cache status.</span>
          </Link>
          <Link className="quick-link-card" to="/users">
            <strong>Inspect user risk</strong>
            <span>Block compromised or abusive accounts.</span>
          </Link>
        </div>
      </Panel>
    </div>
  );
}
