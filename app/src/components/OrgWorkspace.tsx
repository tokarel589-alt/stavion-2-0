import React from "react";
import { signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import { auth } from "../firebase";
import { EntitlementsProvider } from "../context/EntitlementsContext";
import { useOrgMemberships, usePlatformAdmin } from "../hooks";
import { OrgRoutes } from "../routes/OrgRoutes";
import { Shell } from "./Shell";

export const OrgWorkspace = ({
  user,
  orgId,
  setOrgId
}: {
  user: User;
  orgId: string;
  setOrgId: (next: string) => void;
}) => {
  const { memberships, loading: membershipsLoading, error: membershipsError } = useOrgMemberships(
    user.uid,
    orgId,
    setOrgId
  );
  const platformAdmin = usePlatformAdmin(user);

  return (
    <EntitlementsProvider orgId={orgId}>
      <Shell
        user={user}
        orgId={orgId}
        setOrgId={setOrgId}
        onLogout={() => signOut(auth)}
        memberships={memberships}
        membershipsLoading={membershipsLoading}
        membershipsError={membershipsError}
        platformAdminLoading={platformAdmin.loading}
        isPlatformAdmin={platformAdmin.isPlatformAdmin}
      >
        <OrgRoutes user={user} orgId={orgId} setOrgId={setOrgId} platformAdmin={platformAdmin} />
      </Shell>
    </EntitlementsProvider>
  );
};
