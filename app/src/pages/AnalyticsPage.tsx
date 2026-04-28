import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useCollection, useOrgAdminAccess } from "../hooks";

const sumInvoiceAmounts = (rows: Array<Record<string, unknown>>) =>
  rows.reduce((acc, row) => acc + (typeof row.amountCzk === "number" ? row.amountCzk : 0), 0);

const countByProjectStatus = (projects: Array<Record<string, unknown>>) => {
  const map = new Map<string, number>();
  for (const p of projects) {
    const s = String(p.status ?? "unknown");
    map.set(s, (map.get(s) ?? 0) + 1);
  }
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], "cs"));
};

export const AnalyticsPage = ({ orgId }: { orgId: string }) => {
  const { loading: roleLoading, isOrgAdmin } = useOrgAdminAccess(orgId);
  const leads = useCollection(orgId ? `orgs/${orgId}/leads` : undefined, "createdAt");
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");
  const documents = useCollection(orgId ? `orgs/${orgId}/documents` : undefined, "createdAt");
  const invoices = useCollection(
    isOrgAdmin && orgId ? `orgs/${orgId}/invoices` : undefined,
    "issuedAt"
  );

  const invoiceSum = useMemo(() => sumInvoiceAmounts(invoices), [invoices]);
  const statusCounts = useMemo(() => countByProjectStatus(projects), [projects]);

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Analytika</h1>
        <p className="hint">
          Souhrnné počty z dat firmy ve Firestore (živý náhled). Podrobnosti upravíte v jednotlivých modulech.
        </p>
      </div>

      <div className="row-2">
        <div className="card inset-card">
          <h3>Leady</h3>
          <p className="dashboard-stat-number">{leads.length}</p>
          <Link className="btn-secondary-link" to="/leads">
            Otevřít leady
          </Link>
        </div>
        <div className="card inset-card">
          <h3>Zákázky celkem</h3>
          <p className="dashboard-stat-number">{projects.length}</p>
          <Link className="btn-secondary-link" to="/projects">
            Otevřít zakázky
          </Link>
        </div>
      </div>

      <div className="card">
        <h3>Zákázky podle stavu</h3>
        {projects.length === 0 ? (
          <p className="hint">Zatím žádné zakázky.</p>
        ) : (
          <ul className="simple-list">
            {statusCounts.map(([status, n]) => (
              <li key={status}>
                <strong>{status}</strong>: {n}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="row-2">
        <div className="card inset-card">
          <h3>Dokumenty</h3>
          <p className="dashboard-stat-number">{documents.length}</p>
          <Link className="btn-secondary-link" to="/documents">
            Dokumenty
          </Link>
        </div>
        <div className="card inset-card">
          <h3>Faktury</h3>
          {roleLoading ? (
            <p className="hint">Načítám oprávnění…</p>
          ) : !isOrgAdmin ? (
            <p className="hint">Souhrn částek a výpis mají jen role vlastník a správce (Firestore pravidla).</p>
          ) : (
            <>
              <p className="dashboard-stat-number">{invoices.length}</p>
              <p className="hint">
                Součet částek (draft i vystavené): <strong>{invoiceSum.toLocaleString("cs-CZ")} Kč</strong>
              </p>
              <Link className="btn-secondary-link" to="/invoices">
                Faktury
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
