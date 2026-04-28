import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { UpdatePublicCompanyProfileRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import {
  deriveOrgEntitlements,
  getPublicProfileReadinessErrors,
  makePublicProfileKeys,
  normalizePublicProfileList
} from "./publicCompanyUtils.js";
import { getStripePriceLicenseMap } from "./stripeLicenseConfig.js";
import { sanitize } from "./utils.js";

export const makeUpdatePublicCompanyProfile = (db: Firestore) =>
  onCall(async (req) => {
    const payload = UpdatePublicCompanyProfileRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "updatePublicCompanyProfile", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "crmCore");

    const orgRef = db.doc(`orgs/${payload.orgId}`);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      throw new HttpsError("not-found", "Organization not found.");
    }

    const org = orgSnap.data() as Record<string, unknown>;
    const entitlements = deriveOrgEntitlements(org, { priceLicenseMap: getStripePriceLicenseMap() });
    const locations = normalizePublicProfileList(payload.locations);
    const trades = normalizePublicProfileList(payload.trades);
    const profileDraft = {
      slug: sanitize(payload.slug),
      locations,
      trades,
      visibilityState: payload.visibilityState
    };
    const readinessErrors = getPublicProfileReadinessErrors(org, profileDraft, entitlements);
    const publicReady = readinessErrors.length === 0;

    await orgRef.set(
      {
        publicProfile: {
          slug: sanitize(payload.slug),
          headline: payload.headline ? sanitize(payload.headline) : null,
          aboutShort: payload.aboutShort ? sanitize(payload.aboutShort) : null,
          locations,
          locationKeys: makePublicProfileKeys(locations),
          trades,
          tradeKeys: makePublicProfileKeys(trades),
          certifications: normalizePublicProfileList(payload.certifications),
          partnerBadges: normalizePublicProfileList(payload.partnerBadges),
          referenceNote: payload.referenceNote ? sanitize(payload.referenceNote) : null,
          portfolioProjects: payload.portfolioProjects.map((item) => ({
            title: sanitize(item.title),
            location: item.location ? sanitize(item.location) : null,
            summary: item.summary ? sanitize(item.summary) : null
          })),
          galleryImageUrls: payload.galleryImageUrls.map((item) => sanitize(item)),
          publicEmail: payload.publicEmail ? sanitize(payload.publicEmail).toLowerCase() : null,
          publicPhone: payload.publicPhone ? sanitize(payload.publicPhone) : null,
          publicWebsite: payload.publicWebsite ? sanitize(payload.publicWebsite) : null,
          visibilityState: payload.visibilityState,
          publicReady,
          readinessErrors,
          listedPublicly: payload.visibilityState === "published" && publicReady && entitlements.publicListing,
          updatedAt: FieldValue.serverTimestamp()
        },
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );

    await writeAuditLog(db, payload.orgId, req.auth!.uid, "public_company_profile_updated", {
      slug: payload.slug,
      visibilityState: payload.visibilityState,
      publicReady
    });

    return {
      ok: true,
      publicReady,
      readinessErrors,
      listedPublicly: payload.visibilityState === "published" && publicReady && entitlements.publicListing
    };
  });
