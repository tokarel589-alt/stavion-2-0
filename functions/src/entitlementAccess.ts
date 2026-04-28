import type { Firestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { deriveOrgEntitlements } from "./publicCompanyUtils.js";
import { getStripePriceLicenseMap } from "./stripeLicenseConfig.js";

/** Efektivní přístup k modulům (licence + billing), shodné s UI a `getOrgEntitlements`. */
export type EffectiveOrgEntitlementKey =
  | "publicListing"
  | "crmCore"
  | "team"
  | "documents"
  | "invoicing"
  | "diary"
  | "protocols"
  | "worklogs"
  | "analytics";

export const requireOrgEffectiveEntitlement = async (
  db: Firestore,
  orgId: string,
  key: EffectiveOrgEntitlementKey
) => {
  const orgSnap = await db.doc(`orgs/${orgId}`).get();
  if (!orgSnap.exists) {
    throw new HttpsError("not-found", "Organization not found.");
  }
  const ent = deriveOrgEntitlements(orgSnap.data() as Record<string, unknown>, {
    priceLicenseMap: getStripePriceLicenseMap()
  });
  if (!ent[key]) {
    throw new HttpsError(
      "failed-precondition",
      "Tato funkce není v aktuální licenci nebo ve stavu předplatného k dispozici."
    );
  }
};
