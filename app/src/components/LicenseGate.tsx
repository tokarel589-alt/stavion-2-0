import React from "react";
import { Link } from "react-router-dom";
import type { OrgEntitlements } from "../api";
import { useEntitlements } from "../context/EntitlementsContext";

export type GatedOrgFeature =
  | "crmCore"
  | "documents"
  | "invoicing"
  | "team"
  | "diary"
  | "protocols"
  | "worklogs"
  | "analytics";

const featureTitle: Record<GatedOrgFeature, string> = {
  crmCore: "CRM, leady a zakázky",
  documents: "Dokumenty",
  invoicing: "Fakturace",
  team: "Tým a pozvánky",
  diary: "Stavební deník",
  protocols: "Protokoly",
  worklogs: "Evidence práce",
  analytics: "Analytika"
};

export const LicenseGate = ({
  need,
  children
}: {
  need: GatedOrgFeature;
  children: React.ReactNode;
}) => {
  const { entitlements, loading, hasOrgId } = useEntitlements();

  if (!hasOrgId) {
    return (
      <div className="card row">
        <p className="hint">
          Vyberte firmu v horním výběru nebo dokončete{" "}
          <Link className="link-button-primary" to="/onboarding">
            onboarding firmy
          </Link>
          .
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="card row">
        <p className="hint">Načítám oprávnění k modulům…</p>
      </div>
    );
  }

  if (!entitlements?.[need as keyof OrgEntitlements]) {
    return (
      <div className="card row module-locked">
        <h1>Modul není k dispozici</h1>
        <p className="hint">
          Sekce <strong>{featureTitle[need]}</strong> není v aktuální licenci nebo předplatném aktivní. Úpravu licence nebo fakturace
          vyřešíte v nastavení organizace.
        </p>
        <Link className="link-button-primary" to="/settings">
          Otevřít nastavení
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};
