import React from "react";
import { Link } from "react-router-dom";
import { useEntitlements } from "../context/EntitlementsContext";
import { useCollection, useOrgDoc, useOrgAdminAccess } from "../hooks";

export const DashboardPage = ({ orgId }: { orgId: string }) => {
  const org = useOrgDoc(orgId);
  const { loading: roleLoading, isOrgAdmin } = useOrgAdminAccess(orgId);
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");
  const invoices = useCollection(
    isOrgAdmin && orgId ? `orgs/${orgId}/invoices` : undefined,
    "issuedAt"
  );
  const leads = useCollection(orgId ? `orgs/${orgId}/leads` : undefined, "createdAt");
  const { entitlements, loading: entitlementsLoading } = useEntitlements();
  const linksLoading = entitlementsLoading || roleLoading;

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Dashboard</h1>
        <p className="hint">Rychlý přehled stavu firmy a pipeline. Klikněte na dlaždice níže pro přechod do sekcí.</p>
        {org?.billingState ? (
          <p className={String(org.billingState) === "active" ? "success" : "error"}>
            Billing: <strong>{String(org.billingState)}</strong>
            {org.subscriptionStatus ? ` · ${String(org.subscriptionStatus)}` : ""}
          </p>
        ) : null}
        {String(org?.billingState ?? "") === "past_due" ? (
          <p className="hint">Platba je po splatnosti. Dřív než začne ostrý provoz, ověřte Stripe stav a další kroky v billingu.</p>
        ) : null}
        {String(org?.billingState ?? "") === "suspended" || String(org?.billingState ?? "") === "cancelled" ? (
          <p className="hint">Tato organizace je blokovaná pro další mutace dat, dokud se neupraví billing stav.</p>
        ) : null}
      </div>
      <div className="card">
        <h3>Rychlé odkazy</h3>
        {linksLoading ? (
          <p className="hint">Načítám odkazy k modulům…</p>
        ) : (
          <div className="module-grid" aria-label="Rychlé odkazy do sekcí">
            <Link className="btn-secondary-link" to="/leads">
              Leady
            </Link>
            <Link className="btn-secondary-link" to="/projects">
              Zakázky
            </Link>
            {entitlements?.documents ? (
              <Link className="btn-secondary-link" to="/documents">
                Dokumenty
              </Link>
            ) : null}
            {entitlements?.diary ? (
              <Link className="btn-secondary-link" to="/diary">
                Stavební deník
              </Link>
            ) : null}
            {entitlements?.protocols ? (
              <Link className="btn-secondary-link" to="/protocols">
                Protokoly
              </Link>
            ) : null}
            {entitlements?.worklogs ? (
              <Link className="btn-secondary-link" to="/worklogs">
                Evidence práce
              </Link>
            ) : null}
            {entitlements?.invoicing && isOrgAdmin ? (
              <Link className="btn-secondary-link" to="/invoices">
                Faktury
              </Link>
            ) : null}
            {entitlements?.team ? (
              <Link className="btn-secondary-link" to="/team">
                Tým
              </Link>
            ) : null}
            {entitlements?.analytics ? (
              <Link className="btn-secondary-link" to="/analytics">
                Analytika
              </Link>
            ) : null}
            <Link className="btn-secondary-link" to="/settings">
              Nastavení
            </Link>
          </div>
        )}
      </div>
      <div className="row-2">
        <Link className="card dashboard-stat-link" to="/projects">
          <h3>Zákázky</h3>
          <p className="dashboard-stat-number">{projects.length}</p>
          <p className="hint">Přejít na zakázky</p>
        </Link>
        {roleLoading ? (
          <div className="card inset-card">
            <h3>Faktury</h3>
            <p className="hint">Načítám oprávnění…</p>
          </div>
        ) : isOrgAdmin ? (
          entitlements?.invoicing ? (
            <Link className="card dashboard-stat-link" to="/invoices">
              <h3>Faktury</h3>
              <p className="dashboard-stat-number">{invoices.length}</p>
              <p className="hint">Přejít na faktury</p>
            </Link>
          ) : (
            <div className="card inset-card">
              <h3>Faktury</h3>
              <p className="dashboard-stat-number">{invoices.length}</p>
              <p className="hint">V licenci není aktivní modul fakturace — čísla vidíte, úpravy až po rozšíření.</p>
            </div>
          )
        ) : (
          <div className="card inset-card">
            <h3>Faktury</h3>
            <p className="hint">Souhrn a výpis faktur v Firestore mají jen role vlastník a správce.</p>
          </div>
        )}
      </div>
      <Link className="card dashboard-stat-link" to="/leads">
        <h3>Lead pipeline</h3>
        {leads.length === 0 ? (
          <p className="hint">Zatím žádné leady — založte je v sekci Leady.</p>
        ) : (
          <>
            <p className="dashboard-stat-number">{leads.length}</p>
            <p className="hint">Přejít na leady</p>
          </>
        )}
      </Link>
    </section>
  );
};
