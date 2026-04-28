import React from "react";
import type { User } from "firebase/auth";
import { Route, Routes } from "react-router-dom";
import { LicenseGate } from "../components/LicenseGate";
import { AdminPublicLeadsPage } from "../pages/AdminPublicLeadsPage";
import { AcceptInvitePage } from "../pages/AcceptInvitePage";
import { DashboardPage } from "../pages/DashboardPage";
import { DocumentsPage } from "../pages/DocumentsPage";
import { DiaryPage } from "../pages/DiaryPage";
import { InvoicesPage } from "../pages/InvoicesPage";
import { LeadsPage } from "../pages/LeadsPage";
import { OnboardingPage } from "../pages/OnboardingPage";
import { ProjectsPage } from "../pages/ProjectsPage";
import { SettingsPage } from "../pages/SettingsPage";
import { TeamPage } from "../pages/TeamPage";
import { AnalyticsPage } from "../pages/AnalyticsPage";
import { ProtocolsPage } from "../pages/ProtocolsPage";
import { WorkLogsPage } from "../pages/WorkLogsPage";

const PlatformAdminDenied = () => (
  <section className="page-grid">
    <div className="card row">
      <h1>Přístup zamítnut</h1>
      <p className="hint">
        Sekci veřejných leadů vidí jen účty s oprávněním platformního správce STAVION (custom claim{" "}
        <code>stavion_admin</code>).
      </p>
    </div>
  </section>
);

export type OrgRoutesProps = {
  user: User;
  orgId: string;
  setOrgId: (next: string) => void;
  platformAdmin: { loading: boolean; isPlatformAdmin: boolean };
};

export const OrgRoutes = ({ user, orgId, setOrgId, platformAdmin }: OrgRoutesProps) => (
  <Routes>
    <Route
      path="/"
      element={
        <LicenseGate need="crmCore">
          <DashboardPage orgId={orgId} />
        </LicenseGate>
      }
    />
    <Route
      path="/leads"
      element={
        <LicenseGate need="crmCore">
          <LeadsPage orgId={orgId} />
        </LicenseGate>
      }
    />
    <Route
      path="/projects"
      element={
        <LicenseGate need="crmCore">
          <ProjectsPage orgId={orgId} setOrgId={setOrgId} user={user} />
        </LicenseGate>
      }
    />
    <Route
      path="/documents"
      element={
        <LicenseGate need="documents">
          <DocumentsPage orgId={orgId} setOrgId={setOrgId} user={user} />
        </LicenseGate>
      }
    />
    <Route
      path="/diary"
      element={
        <LicenseGate need="diary">
          <DiaryPage orgId={orgId} user={user} />
        </LicenseGate>
      }
    />
    <Route
      path="/protocols"
      element={
        <LicenseGate need="protocols">
          <ProtocolsPage orgId={orgId} user={user} />
        </LicenseGate>
      }
    />
    <Route
      path="/worklogs"
      element={
        <LicenseGate need="worklogs">
          <WorkLogsPage orgId={orgId} user={user} />
        </LicenseGate>
      }
    />
    <Route
      path="/invoices"
      element={
        <LicenseGate need="invoicing">
          <InvoicesPage orgId={orgId} />
        </LicenseGate>
      }
    />
    <Route
      path="/team"
      element={
        <LicenseGate need="team">
          <TeamPage orgId={orgId} userUid={user.uid} />
        </LicenseGate>
      }
    />
    <Route
      path="/analytics"
      element={
        <LicenseGate need="analytics">
          <AnalyticsPage orgId={orgId} />
        </LicenseGate>
      }
    />
    <Route path="/settings" element={<SettingsPage orgId={orgId} />} />
    <Route
      path="/admin-leads"
      element={
        platformAdmin.loading ? (
          <div className="card row">
            <p className="hint">Ověřuji oprávnění…</p>
          </div>
        ) : platformAdmin.isPlatformAdmin ? (
          <AdminPublicLeadsPage orgId={orgId} />
        ) : (
          <PlatformAdminDenied />
        )
      }
    />
    <Route path="/onboarding" element={<OnboardingPage user={user} setOrgId={setOrgId} />} />
    <Route path="/pozvanka" element={<AcceptInvitePage setOrgId={setOrgId} />} />
  </Routes>
);
