import { useEffect, useState } from "react";
import { Panel } from "../components/Panel";
import { EmptyState, PageHeader } from "../components/ui";
import { adminApi } from "../lib/api";
import type { AdminAuditResponse } from "../lib/contracts";

const emptyAudit: AdminAuditResponse = {
  items: [],
  total: 0,
};

export function AuditPage() {
  const [filters, setFilters] = useState({ search: "", action: "", entity: "" });
  const [data, setData] = useState<AdminAuditResponse>(emptyAudit);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setData(await adminApi.audit(filters));
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, [filters.search, filters.action, filters.entity]);

  return (
    <div className="page-stack">
      <PageHeader title="Audit" subtitle="Trace high-impact admin actions." />

      <Panel title="Filters" subtitle="Narrow down by actor intent and object.">
        <div className="toolbar toolbar-inline">
          <input placeholder="Search" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} />
          <input placeholder="Action" value={filters.action} onChange={(event) => setFilters({ ...filters, action: event.target.value })} />
          <input placeholder="Entity" value={filters.entity} onChange={(event) => setFilters({ ...filters, entity: event.target.value })} />
        </div>
      </Panel>

      <Panel title="Entries" subtitle={`Latest ${data.items.length} records.`}>
        {loading ? <EmptyState text="Loading audit records…" /> : null}
        {!loading && data.items.length === 0 ? <EmptyState text="No audit records found." /> : null}
        {data.items.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td>{new Date(row.createdAt).toLocaleString()}</td>
                  <td>{row.actorUserId}</td>
                  <td>{row.action}</td>
                  <td>{row.entity} / {row.entityId}</td>
                  <td className="details-cell">{JSON.stringify(row.details ?? {})}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Panel>
    </div>
  );
}
