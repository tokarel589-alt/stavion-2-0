import { FieldValue } from "firebase-admin/firestore";
import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { CreateProjectRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeCreateProject = (db: Firestore) =>
  onCall(async (req) => {
    const payload = CreateProjectRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "createProject", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "crmCore");

    let leadRef: DocumentReference | null = null;
    let leadData:
      | {
          customerName?: string;
          customerEmail?: string | null;
          customerPhone?: string | null;
        }
      | null = null;
    if (payload.leadId) {
      leadRef = db.doc(`orgs/${payload.orgId}/leads/${payload.leadId}`);
      const leadSnap = await leadRef.get();
      if (!leadSnap.exists) {
        throw new HttpsError("not-found", "Lead not found for project creation.");
      }
      leadData = leadSnap.data() as {
        customerName?: string;
        customerEmail?: string | null;
        customerPhone?: string | null;
      };
    }

    const ref = await db.collection(`orgs/${payload.orgId}/projects`).add({
      leadId: payload.leadId ?? null,
      name: sanitize(payload.name),
      customerName: leadData?.customerName ?? null,
      customerEmail: leadData?.customerEmail ?? null,
      customerPhone: leadData?.customerPhone ?? null,
      status: payload.status,
      startsAt: payload.startsAt ?? null,
      endsAt: payload.endsAt ?? null,
      createdBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    if (leadRef) {
      await leadRef.set(
        {
          projectId: ref.id,
          projectName: sanitize(payload.name),
          projectStatus: payload.status,
          projectLinkedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "project_created", { projectId: ref.id });
    return { id: ref.id };
  });
