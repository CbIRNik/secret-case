import { useEffect, useMemo, useState } from "react";
import { Panel } from "../components/Panel";
import { EmptyState, MetricCard, PageHeader, StatusBadge } from "../components/ui";
import { adminApi } from "../lib/api";
import type { AdminUserDto } from "../lib/contracts";

export function UsersPage() {
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setUsers(await adminApi.users());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const highRiskUsers = useMemo(() => users.filter((user) => (user.riskScore ?? 0) >= 60).length, [users]);
  const blockedUsers = useMemo(() => users.filter((user) => user.status === "BLOCKED").length, [users]);

  return (
    <div className="page-stack">
      <PageHeader
        title="Users"
        subtitle="Fast view of account state and risk posture."
        action={<button onClick={() => void load()} disabled={loading}>Refresh</button>}
      />
      {error ? <p className="error-banner">{error}</p> : null}

      <Panel title="User summary" subtitle="Counts for quick triage.">
        <div className="metrics-grid compact">
          <MetricCard label="Total users" value={users.length} />
          <MetricCard label="Blocked" value={blockedUsers} tone="warning" />
          <MetricCard label="High risk (60+)" value={highRiskUsers} tone="warning" />
        </div>
      </Panel>

      <Panel title="User list" subtitle="Only essential details for decisions.">
        {loading ? <EmptyState text="Loading users…" /> : null}
        {!loading && users.length === 0 ? <EmptyState text="No users found." /> : null}
        {users.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Roles</th>
                <th>Risk</th>
                <th>Wallet</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.email}</strong>
                    <div className="muted-text">{user.name}</div>
                  </td>
                  <td>{user.roles.join(", ")}</td>
                  <td>{user.riskScore ?? 0}{user.riskReason ? ` · ${user.riskReason}` : ""}</td>
                  <td>{user.walletBalanceBerries ?? 0} / {user.walletHoldBerries ?? 0}</td>
                  <td><StatusBadge status={user.status} /></td>
                  <td>
                    {user.status === "ACTIVE" ? (
                      <button onClick={() => void adminApi.blockUser(user.id).then(load)}>Block</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Panel>
    </div>
  );
}
