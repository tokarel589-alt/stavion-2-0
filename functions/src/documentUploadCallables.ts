import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { GetSignedUploadUrlRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { safeStorageFileName } from "./utils.js";

export const makeGetSignedUploadUrl = (db: Firestore) =>
  onCall(async (req) => {
    const payload = GetSignedUploadUrlRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "getSignedUploadUrl", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "documents");

    const projectSnap = await db.doc(`orgs/${payload.orgId}/projects/${payload.projectId}`).get();
    if (!projectSnap.exists) {
      throw new HttpsError("not-found", "Project not found.");
    }

    const safeName = safeStorageFileName(payload.fileName);
    const objectPath = `orgs/${payload.orgId}/projects/${payload.projectId}/docs/${randomUUID()}/${safeName}`;
    const bucket = getStorage().bucket();
    const file = bucket.file(objectPath);
    const expires = Date.now() + 15 * 60 * 1000;
    const [uploadUrl] = await file.getSignedUrl({
      version: "v4",
      action: "write",
      expires,
      contentType: payload.contentType
    });

    return { uploadUrl, objectPath, expiresAt: new Date(expires).toISOString() };
  });
