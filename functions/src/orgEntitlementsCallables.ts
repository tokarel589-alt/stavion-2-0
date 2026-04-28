import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { GetOrgEntitlementsRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole } from "./coreAccess.js";
import { buildPublicCompanyResponse } from "./publicCompanyBuild.js";

export const makeGetOrgEntitlements = (db: Firestore) =>
  onCall(async (req) => {
    const payload = GetOrgEntitlementsRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "getOrgEntitlements", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);

    const orgSnap = await db.doc(`orgs/${payload.orgId}`).get();
    if (!orgSnap.exists) {
      throw new HttpsError("not-found", "Organization not found.");
    }
    const org = orgSnap.data() as Record<string, unknown>;
    const publicCompany = buildPublicCompanyResponse(payload.orgId, org);
    return {
      ...publicCompany.entitlements,
      publicProfile: {
        slug: publicCompany.slug,
        visibilityState: publicCompany.visibilityState,
        publicReady: publicCompany.publicReady,
        listedPublicly: publicCompany.listedPublicly,
        readinessErrors: publicCompany.readinessErrors
      }
    };
  });
