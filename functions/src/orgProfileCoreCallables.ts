import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { UpdateOrgProfileRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeUpdateOrgProfile = (db: Firestore) =>
  onCall(async (req) => {
    const payload = UpdateOrgProfileRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "updateOrgProfile", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "crmCore");

    await db.doc(`orgs/${payload.orgId}`).set(
      {
        name: sanitize(payload.name),
        contactName: payload.contactName ? sanitize(payload.contactName) : null,
        ico: payload.ico ? sanitize(payload.ico) : null,
        dic: payload.dic ? sanitize(payload.dic) : null,
        phone: payload.phone ? sanitize(payload.phone) : null,
        website: payload.website ? sanitize(payload.website) : null,
        about: payload.about ? sanitize(payload.about) : null,
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "org_profile_updated", {});
    return { ok: true };
  });
