import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { AdminSetOrgBillingStateRequestSchema } from "@stavion/shared";
import { assertPlatformAdmin, writeAuditLog } from "./coreAccess.js";
import { sanitize } from "./utils.js";

export const makeAdminSetOrgBillingState = (db: Firestore) =>
  onCall(async (req) => {
    const payload = AdminSetOrgBillingStateRequestSchema.parse(req.data);
    const uid = req.auth?.uid;
    assertPlatformAdmin(req.auth);

    await db.doc(`orgs/${payload.orgId}`).set(
      {
        billingState: payload.state,
        billingReason: sanitize(payload.reason),
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );
    await writeAuditLog(db, payload.orgId, uid!, "admin_billing_state_updated", {
      state: payload.state,
      reason: payload.reason
    });
    return { ok: true };
  });
