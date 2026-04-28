import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { CreateDiaryEntryRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeCreateDiaryEntry = (db: Firestore) =>
  onCall(async (req) => {
    const payload = CreateDiaryEntryRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "createDiaryEntry", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "diary");

    const projectRef = db.doc(`orgs/${payload.orgId}/projects/${payload.projectId}`);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      throw new HttpsError("not-found", "Project not found for diary entry.");
    }

    const ref = await db.collection(`orgs/${payload.orgId}/projects/${payload.projectId}/diary_entries`).add({
      title: payload.title ? sanitize(payload.title) : null,
      body: sanitize(payload.body),
      occurredOn: payload.occurredOn ?? null,
      createdBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "diary_entry_created", {
      projectId: payload.projectId,
      entryId: ref.id
    });
    return { id: ref.id };
  });
