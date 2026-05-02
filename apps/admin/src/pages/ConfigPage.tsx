import { useEffect, useMemo, useState } from "react";
import { Panel } from "../components/Panel";
import { EmptyState, PageHeader } from "../components/ui";
import { adminApi } from "../lib/api";
import type { AdminConfigResponse } from "../lib/contracts";

export function ConfigPage() {
  const [config, setConfig] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const response: AdminConfigResponse = await adminApi.config();
    setConfig(response.config);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const entries = useMemo(() => Object.entries(config).sort(([a], [b]) => a.localeCompare(b)), [config]);

  async function save() {
    setSaving(true);
    await adminApi.patchConfig(config);
    await load();
    setSaving(false);
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Config"
        subtitle="Runtime key/value controls for operations."
        action={<button onClick={() => void save()} disabled={saving || loading}>{saving ? "Saving…" : "Save all"}</button>}
      />

      <Panel title="Configuration keys" subtitle="Edit values directly and reset individual keys.">
        {loading ? <EmptyState text="Loading config…" /> : null}
        {!loading && entries.length === 0 ? <EmptyState text="No configuration keys available." /> : null}

        <div className="config-grid">
          {entries.map(([key, value]) => (
            <label key={key} className="config-item">
              <span>{key}</span>
              <input
                value={String(value ?? "")}
                onChange={(event) => setConfig({ ...config, [key]: event.target.value })}
              />
              <button type="button" onClick={() => void adminApi.deleteConfigKey(key).then(load)}>
                Reset
              </button>
            </label>
          ))}
        </div>
      </Panel>
    </div>
  );
}
