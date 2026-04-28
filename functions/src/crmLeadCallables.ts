import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { CreateLeadRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeCreateLead = (db: Firestore) =>
  onCall(async (req) => {
    const payload = CreateLeadRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "createLead", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "crmCore");

    const ref = await db.collection(`orgs/${payload.orgId}/leads`).add({
      title: sanitize(payload.title),
      customerName: sanitize(payload.customerName),
      customerEmail: payload.customerEmail ? sanitize(payload.customerEmail) : null,
      customerPhone: payload.customerPhone ? sanitize(payload.customerPhone) : null,
      valueEstimateCzk: payload.valueEstimateCzk ?? null,
      notes: payload.notes ? sanitize(payload.notes) : null,
      createdBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "lead_created", { leadId: ref.id });
    return { id: ref.id };
  });
