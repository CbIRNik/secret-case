import { NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/integrations", label: "Integrations" },
  { to: "/service-control", label: "Service control" },
];

export function AppShell(props: { onLogout: () => Promise<void> }) {
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="brand-block">
          <p className="eyebrow">Secret Set</p>
          <h1>Admin</h1>
          <p>Only essential controls.</p>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link${isActive ? " nav-link-active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-nav">
          <button type="button" className="nav-link nav-link-button" onClick={() => void props.onLogout()}>
            Sign out
          </button>
          <a className="nav-link" href="/">
            Back to app
          </a>
        </div>
      </aside>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
