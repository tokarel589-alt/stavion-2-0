import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { CreateInvoiceRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeCreateInvoice = (db: Firestore) =>
  onCall(async (req) => {
    const payload = CreateInvoiceRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "createInvoice", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "invoicing");

    const projectRef = db.doc(`orgs/${payload.orgId}/projects/${payload.projectId}`);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      throw new HttpsError("not-found", "Project not found for invoice.");
    }

    const ref = await db.collection(`orgs/${payload.orgId}/invoices`).add({
      projectId: payload.projectId,
      issueDate: payload.issueDate,
      dueDate: payload.dueDate,
      amountCzk: payload.amountCzk,
      vatRate: payload.vatRate,
      note: payload.note ? sanitize(payload.note) : null,
      state: "draft",
      createdBy: req.auth!.uid,
      issuedAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "invoice_created", { invoiceId: ref.id });
    return { id: ref.id };
  });
