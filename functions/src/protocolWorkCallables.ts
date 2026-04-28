import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { CreateProtocolEntryRequestSchema, CreateWorkLogRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeCreateProtocolEntry = (db: Firestore) =>
  onCall(async (req) => {
    const payload = CreateProtocolEntryRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "createProtocolEntry", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "protocols");

    const projectRef = db.doc(`orgs/${payload.orgId}/projects/${payload.projectId}`);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      throw new HttpsError("not-found", "Project not found for protocol entry.");
    }

    const ref = await db.collection(`orgs/${payload.orgId}/projects/${payload.projectId}/protocol_entries`).add({
      title: sanitize(payload.title),
      body: payload.body ? sanitize(payload.body) : null,
      kind: payload.kind,
      occurredOn: payload.occurredOn ?? null,
      createdBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "protocol_entry_created", {
      projectId: payload.projectId,
      entryId: ref.id
    });
    return { id: ref.id };
  });

export const makeCreateWorkLog = (db: Firestore) =>
  onCall(async (req) => {
    const payload = CreateWorkLogRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "createWorkLog", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin", "worker"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "worklogs");

    const projectRef = db.doc(`orgs/${payload.orgId}/projects/${payload.projectId}`);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists) {
      throw new HttpsError("not-found", "Project not found for work log.");
    }

    const ref = await db.collection(`orgs/${payload.orgId}/projects/${payload.projectId}/work_logs`).add({
      description: sanitize(payload.description),
      durationMinutes: payload.durationMinutes,
      workedDate: payload.workedDate,
      createdBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "work_log_created", {
      projectId: payload.projectId,
      entryId: ref.id
    });
    return { id: ref.id };
  });
