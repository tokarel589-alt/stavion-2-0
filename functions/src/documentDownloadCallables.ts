import type { Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { GetSignedDownloadUrlRequestSchema } from "@stavion/shared";
import { assertAuth, assertObjectPathForOrg, assertRateLimit, requireOrgRole } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";

export const makeGetSignedDownloadUrl = (db: Firestore) =>
  onCall(async (req) => {
    const payload = GetSignedDownloadUrlRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "getSignedDownloadUrl", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "documents");

    const documentRef = db.doc(`orgs/${payload.orgId}/documents/${payload.documentId}`);
    const documentSnap = await documentRef.get();
    if (!documentSnap.exists) {
      throw new HttpsError("not-found", "Document not found.");
    }
    const objectPath = String(documentSnap.data()?.storagePath ?? "");
    if (!objectPath) {
      throw new HttpsError("failed-precondition", "Document does not have a storage path.");
    }
    assertObjectPathForOrg(payload.orgId, objectPath);
    const bucket = getStorage().bucket();
    const file = bucket.file(objectPath);
    const [exists] = await file.exists();
    if (!exists) {
      throw new HttpsError("not-found", "Object not found.");
    }
    const expires = Date.now() + 15 * 60 * 1000;
    const [url] = await file.getSignedUrl({ version: "v4", action: "read", expires });
    return { url, expiresAt: new Date(expires).toISOString() };
  });
