import React from "react";
import { Link, NavLink } from "react-router-dom";
import type { User } from "firebase/auth";
import { CallableErrorAlert } from "./CallableErrorAlert";
import { useEntitlements } from "../context/EntitlementsContext";
import { type OrgMembershipOption, useOrgAdminAccess } from "../hooks";

const lockTitle = "Není v licenci nebo předplatné neumožňuje přístup.";
const invoicesRoleTitle = "Výpis a správa faktur je jen pro roli vlastník nebo správce organizace.";

export const Shell = ({
  user,
  orgId,
  setOrgId,
  onLogout,
  memberships,
  membershipsLoading,
  membershipsError,
  platformAdminLoading,
  isPlatformAdmin,
  children
}: {
  user: User;
  orgId: string;
  setOrgId: (next: string) => void;
  onLogout: () => Promise<void>;
  memberships: OrgMembershipOption[];
  membershipsLoading: boolean;
  membershipsError: string | null;
  /** Dokud se čte token, neskrývat odkaz adminům kvůli krátkému „chybějícímu“ odkazu. */
  platformAdminLoading: boolean;
  /** Zobrazit položku Admin leady (claim stavion_admin). */
  isPlatformAdmin: boolean;
  children: React.ReactNode;
}) => {
  const { entitlements, loading, refresh, refreshError, clearRefreshError } = useEntitlements();
  const { loading: roleLoading, isOrgAdmin } = useOrgAdminAccess(orgId);
  const allow = (
    key: "crmCore" | "documents" | "invoicing" | "team" | "diary" | "protocols" | "worklogs" | "analytics"
  ) => !loading && !!entitlements?.[key];

  const navClass = (active: boolean, ok: boolean) => `${active ? "active" : ""}${!ok ? " nav-locked" : ""}`.trim();

  const showOnboardingInNav = !membershipsLoading && memberships.length === 0;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">STAVION</div>
        <div className="hint" style={{ marginBottom: 18 }}>
          {user.email}
        </div>
        <nav className="nav" aria-label="Hlavní navigace">
          <NavLink
            to="/"
            title={!allow("crmCore") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("crmCore"))}
            onClick={(e) => {
              if (!allow("crmCore")) e.preventDefault();
            }}
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/leads"
            title={!allow("crmCore") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("crmCore"))}
            onClick={(e) => {
              if (!allow("crmCore")) e.preventDefault();
            }}
          >
            Leady
          </NavLink>
          <NavLink
            to="/projects"
            title={!allow("crmCore") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("crmCore"))}
            onClick={(e) => {
              if (!allow("crmCore")) e.preventDefault();
            }}
          >
            Zákázky
          </NavLink>
          <NavLink
            to="/documents"
            title={!allow("documents") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("documents"))}
            onClick={(e) => {
              if (!allow("documents")) e.preventDefault();
            }}
          >
            Dokumenty
          </NavLink>
          <NavLink
            to="/diary"
            title={!allow("diary") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("diary"))}
            onClick={(e) => {
              if (!allow("diary")) e.preventDefault();
            }}
          >
            Deník
          </NavLink>
          <NavLink
            to="/protocols"
            title={!allow("protocols") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("protocols"))}
            onClick={(e) => {
              if (!allow("protocols")) e.preventDefault();
            }}
          >
            Protokoly
          </NavLink>
          <NavLink
            to="/worklogs"
            title={!allow("worklogs") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("worklogs"))}
            onClick={(e) => {
              if (!allow("worklogs")) e.preventDefault();
            }}
          >
            Evidence práce
          </NavLink>
          <NavLink
            to="/invoices"
            title={
              !allow("invoicing")
                ? lockTitle
                : !roleLoading && !isOrgAdmin
                  ? invoicesRoleTitle
                  : undefined
            }
            className={({ isActive }) =>
              navClass(isActive, allow("invoicing") && (roleLoading || isOrgAdmin))
            }
            onClick={(e) => {
              if (!allow("invoicing")) e.preventDefault();
              else if (!roleLoading && !isOrgAdmin) e.preventDefault();
            }}
          >
            Faktury
          </NavLink>
          <NavLink
            to="/team"
            title={!allow("team") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("team"))}
            onClick={(e) => {
              if (!allow("team")) e.preventDefault();
            }}
          >
            Tým
          </NavLink>
          <NavLink
            to="/analytics"
            title={!allow("analytics") ? lockTitle : undefined}
            className={({ isActive }) => navClass(isActive, allow("analytics"))}
            onClick={(e) => {
              if (!allow("analytics")) e.preventDefault();
            }}
          >
            Analytika
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => (isActive ? "active" : "")}>
            Nastavení
          </NavLink>
          {!platformAdminLoading && isPlatformAdmin ? (
            <NavLink to="/admin-leads" className={({ isActive }) => (isActive ? "active" : "")}>
              Admin leady
            </NavLink>
          ) : null}
          {showOnboardingInNav ? (
            <NavLink to="/onboarding" className={({ isActive }) => (isActive ? "active" : "")}>
              Onboarding
            </NavLink>
          ) : null}
        </nav>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="org-switch">
            <label htmlFor="org-select">Firma</label>
            {membershipsLoading ? (
              <span className="hint">Načítám firmy…</span>
            ) : membershipsError ? (
              <span className="error" style={{ marginLeft: 8 }}>
                {membershipsError}
              </span>
            ) : memberships.length > 0 ? (
              <>
                <select
                  id="org-select"
                  value={orgId}
                  onChange={(e) => setOrgId(e.target.value)}
                  aria-label="Vyberte firmu"
                  style={{ minWidth: 260 }}
                >
                  {memberships.map((m) => (
                    <option key={m.orgId} value={m.orgId}>
                      {m.name} · {m.role}
                    </option>
                  ))}
                </select>
                <details style={{ marginTop: 8 }}>
                  <summary className="hint">Ruční Org ID</summary>
                  <input
                    id="orgId-manual"
                    value={orgId}
                    onChange={(e) => setOrgId(e.target.value)}
                    placeholder="org_xxx"
                    style={{ minWidth: 210, marginTop: 6 }}
                  />
                </details>
              </>
            ) : (
              <>
                <p className="hint" style={{ margin: "0 0 8px 0", maxWidth: 460 }}>
                  Nejste členem žádné firmy — dokončete{" "}
                  <Link to="/onboarding">onboarding</Link>, použijte odkaz z pozvánkového e-mailu, nebo stránku{" "}
                  <Link to="/pozvanka">Přijmout pozvánku</Link> (parametry <code>org</code> a <code>invite</code> doplní
                  odkaz z mailu).
                </p>
                <label htmlFor="orgId-empty">Ruční Org ID (podpora)</label>
                <input
                  id="orgId-empty"
                  value={orgId}
                  onChange={(e) => setOrgId(e.target.value)}
                  placeholder="org_xxx"
                  style={{ minWidth: 210 }}
                />
              </>
            )}
          </div>
          <button className="secondary" onClick={() => void onLogout()}>
            Odhlasit
          </button>
        </header>
        {refreshError ? (
          <div
            className="card"
            role="alert"
            style={{
              margin: "0 24px 16px",
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "flex-start",
              justifyContent: "space-between",
              borderColor: "rgba(200, 60, 60, 0.35)"
            }}
          >
            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <strong style={{ display: "block", marginBottom: 6 }}>Nepodařilo se obnovit oprávnění z cloudu</strong>
              <CallableErrorAlert error={refreshError} />
              <p className="hint" style={{ marginTop: 8 }}>
                Zobrazené informace o licenci mohou být ze staršího načtení. Po připojení zkuste znovu.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="secondary" onClick={() => clearRefreshError()}>
                Skrýt
              </button>
              <button type="button" onClick={() => void refresh()}>
                Zkusit znovu
              </button>
            </div>
          </div>
        ) : null}
        <div className="content">{children}</div>
      </main>
    </div>
  );
};
