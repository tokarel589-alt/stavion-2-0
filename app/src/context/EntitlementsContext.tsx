import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, type OrgEntitlements } from "../api";

type EntitlementsContextValue = {
  entitlements: OrgEntitlements | null;
  loading: boolean;
  refresh: () => Promise<void>;
  /** Selhání posledního načtení při stejné firmě — předchozí entitlements zůstávají; při přepnutí firmy se stav vyčistí. */
  refreshError: unknown | null;
  clearRefreshError: () => void;
  /** Má uživatel vybranou organizaci (ne prázdný orgId). */
  hasOrgId: boolean;
};

const EntitlementsContext = createContext<EntitlementsContextValue | null>(null);

export const EntitlementsProvider = ({ orgId, children }: { orgId: string; children: React.ReactNode }) => {
  const [entitlements, setEntitlements] = useState<OrgEntitlements | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshError, setRefreshError] = useState<unknown | null>(null);
  const hasOrgId = orgId.trim().length > 0;

  const clearRefreshError = useCallback(() => {
    setRefreshError(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!hasOrgId) {
      setEntitlements(null);
      setRefreshError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getOrgEntitlements({ orgId });
      setEntitlements(data);
      setRefreshError(null);
    } catch (err) {
      setRefreshError(err);
      // Neodstraňovat již načtená oprávnění — uživatel vidí poslední konzistentní stav.
    } finally {
      setLoading(false);
    }
  }, [hasOrgId, orgId]);

  const orgSwitchRef = useRef<string | null>(null);
  useEffect(() => {
    if (orgSwitchRef.current !== orgId) {
      orgSwitchRef.current = orgId;
      if (orgId.trim()) {
        setEntitlements(null);
        setRefreshError(null);
      }
    }
    void refresh();
  }, [orgId, refresh]);

  const value = useMemo(
    () => ({ entitlements, loading, refresh, refreshError, clearRefreshError, hasOrgId }),
    [entitlements, loading, refresh, refreshError, clearRefreshError, hasOrgId]
  );

  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
};

export const useEntitlements = () => {
  const ctx = useContext(EntitlementsContext);
  if (!ctx) {
    throw new Error("useEntitlements must be used within EntitlementsProvider");
  }
  return ctx;
};
