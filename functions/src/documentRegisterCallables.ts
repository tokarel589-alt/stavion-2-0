import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { RegisterDocumentRequestSchema } from "@stavion/shared";
import { assertAuth, assertObjectPathForOrg, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeRegisterDocument = (db: Firestore) =>
  onCall(async (req) => {
    const payload = RegisterDocumentRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "registerDocument", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "documents");

    assertObjectPathForOrg(payload.orgId, payload.storageObjectPath);
    const projectPrefix = `orgs/${payload.orgId}/projects/${payload.projectId}/`;
    if (!payload.storageObjectPath.startsWith(projectPrefix)) {
      throw new HttpsError("invalid-argument", "Object path does not match project.");
    }

    const projectSnap = await db.doc(`orgs/${payload.orgId}/projects/${payload.projectId}`).get();
    if (!projectSnap.exists) {
      throw new HttpsError("not-found", "Project not found.");
    }

    const ref = await db.collection(`orgs/${payload.orgId}/documents`).add({
      projectId: payload.projectId,
      title: sanitize(payload.title),
      storagePath: payload.storageObjectPath,
      sizeBytes: payload.sizeBytes,
      contentType: payload.contentType,
      createdBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "document_registered", {
      documentId: ref.id,
      projectId: payload.projectId
    });
    return { id: ref.id };
  });
