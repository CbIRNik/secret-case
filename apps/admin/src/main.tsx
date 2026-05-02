import React, { useEffect, useMemo, useState } from "react";
import ReactDOM from "react-dom/client";
import {
  Navigate,
  RouterProvider,
  createHashRouter,
} from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { adminApi } from "./lib/api";
import { IntegrationsPage } from "./pages/IntegrationsPage";
import { ServiceControlPage } from "./pages/ServiceControlPage";
import "./styles.css";

function AdminAuthGate() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin");
  const [name, setName] = useState("Temporary Admin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useMemo(
    () =>
      createHashRouter([
        {
          path: "/",
          element: <AppShell onLogout={async () => {
            await adminApi.logout();
            setAuthenticated(false);
          }} />,
          children: [
            { index: true, element: <Navigate to="/integrations" replace /> },
            { path: "integrations", element: <IntegrationsPage /> },
            { path: "service-control", element: <ServiceControlPage /> },
            { path: "*", element: <Navigate to="/integrations" replace /> },
          ],
        },
      ]),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    void adminApi.session()
      .then((session) => {
        if (cancelled) {
          return;
        }
        setAuthenticated(Boolean(session.authenticated && session.user?.roles?.includes("ADMIN")));
      })
      .catch(() => {
        if (!cancelled) {
          setAuthenticated(false);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "register") {
        await adminApi.register({
          username,
          password,
          name,
        });
      } else {
        await adminApi.login({ username, password });
      }
      setAuthenticated(true);
      window.location.hash = "/integrations";
    } catch (submissionError) {
      setError(
        submissionError instanceof Error ? submissionError.message : "Unable to authenticate.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="auth-state-shell">
        <div className="auth-state-card">
          <h2>Checking admin session…</h2>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="auth-state-shell">
        <form className="auth-state-card auth-form" onSubmit={(event) => void submit(event)}>
          <p className="eyebrow">Admin access</p>
          <h2>{mode === "login" ? "Sign in with credentials" : "Register admin credentials"}</h2>
          <p className="muted-text">
            Temporary flow for admin bootstrap. Default bootstrap credentials: <strong>admin/admin</strong>.
          </p>
          <label>
            Username
            <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </label>
          {mode === "register" ? (
            <label>
              Display name
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
            </label>
          ) : null}
          {error ? <p className="error-banner">{error}</p> : null}
          <div className="panel-actions">
            <button type="submit" disabled={busy}>
              {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Register"}
            </button>
            <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")} disabled={busy}>
              {mode === "login" ? "Need registration?" : "Back to sign in"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return <RouterProvider router={router} />;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AdminAuthGate />
  </React.StrictMode>,
);
