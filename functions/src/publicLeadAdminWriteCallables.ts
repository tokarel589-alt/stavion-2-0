import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  AdminPromotePublicLeadToOrgLeadRequestSchema,
  AdminUpdatePublicLeadStatusRequestSchema
} from "@stavion/shared";
import { assertPlatformAdmin, assertRateLimit, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { isAllowedPublicLeadStatusTransition } from "./publicLeadUtils.js";
import { sanitizeRateLimitSubject, sanitize } from "./utils.js";

export const makeAdminUpdatePublicLeadStatus = (db: Firestore) =>
  onCall(async (req) => {
    assertPlatformAdmin(req.auth);
    const payload = AdminUpdatePublicLeadStatusRequestSchema.parse(req.data);
    await assertRateLimit(db, "adminUpdatePublicLeadStatus", req.auth!.uid);

    if (payload.requestId) {
      const idempotencyRef = db.doc(`_idempotency/admin_status_${sanitizeRateLimitSubject(payload.requestId)}`);
      const idempotencySnap = await idempotencyRef.get();
      if (idempotencySnap.exists) {
        const data = idempotencySnap.data() as { previousStatus?: string; status?: string };
        return {
          ok: true,
          previousStatus: data.previousStatus ?? "unknown",
          status: data.status ?? payload.status,
          idempotent: true as const
        };
      }
    }

    const leadRef = db.doc(`public_leads/${payload.leadId}`);
    const leadSnap = await leadRef.get();
    if (!leadSnap.exists) {
      throw new HttpsError("not-found", "Public lead not found.");
    }
    const current = leadSnap.data() as { status?: string };
    const previousStatus = current.status ?? "new";
    if (!isAllowedPublicLeadStatusTransition(previousStatus, payload.status)) {
      throw new HttpsError(
        "failed-precondition",
        `Invalid status transition from ${previousStatus} to ${payload.status}.`
      );
    }
    if ((payload.status === "won" || payload.status === "lost") && !payload.note?.trim()) {
      throw new HttpsError("invalid-argument", "A note is required when closing a lead as won/lost.");
    }

    await leadRef.set(
      {
        status: payload.status,
        statusNote: payload.note ? sanitize(payload.note) : null,
        statusHistory: FieldValue.arrayUnion({
          from: previousStatus,
          to: payload.status,
          note: payload.note ? sanitize(payload.note) : null,
          by: req.auth!.uid,
          at: new Date().toISOString()
        }),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: req.auth!.uid
      },
      { merge: true }
    );

    await db.collection("admin_audit_logs").add({
      actorUid: req.auth!.uid,
      action: "public_lead_status_updated",
      target: { leadId: payload.leadId, from: previousStatus, to: payload.status },
      at: FieldValue.serverTimestamp()
    });

    if (payload.requestId) {
      await db.doc(`_idempotency/admin_status_${sanitizeRateLimitSubject(payload.requestId)}`).set({
        previousStatus,
        status: payload.status,
        leadId: payload.leadId,
        actorUid: req.auth!.uid,
        ttlAt: Date.now() + 1000 * 60 * 60 * 24,
        createdAt: FieldValue.serverTimestamp()
      });
    }

    return { ok: true, previousStatus, status: payload.status, idempotent: false as const };
  });

export const makeAdminPromotePublicLeadToOrgLead = (db: Firestore) =>
  onCall(async (req) => {
    assertPlatformAdmin(req.auth);
    const payload = AdminPromotePublicLeadToOrgLeadRequestSchema.parse(req.data);
    await assertRateLimit(db, "adminPromotePublicLeadToOrgLead", req.auth!.uid);

    const orgRef = db.doc(`orgs/${payload.orgId}`);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      throw new HttpsError("not-found", "Target organization not found.");
    }
    await requireOrgEffectiveEntitlement(db, payload.orgId, "crmCore");

    const publicLeadRef = db.doc(`public_leads/${payload.leadId}`);
    const publicLeadSnap = await publicLeadRef.get();
    if (!publicLeadSnap.exists) {
      throw new HttpsError("not-found", "Public lead not found.");
    }
    const publicLead = publicLeadSnap.data() as {
      companyName?: string;
      contactName?: string;
      email?: string;
      phone?: string;
      message?: string;
      promotedLeadId?: string;
    };

    if (publicLead.promotedLeadId) {
      return { ok: true, orgLeadId: publicLead.promotedLeadId, alreadyPromoted: true as const };
    }

    const title = payload.title?.trim() || `Poptavka: ${publicLead.companyName ?? "Neznama firma"}`;
    const mergedNotes = [payload.notes, publicLead.message ? `Web poptavka: ${publicLead.message}` : null]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 4000);

    const orgLeadRef = db.collection(`orgs/${payload.orgId}/leads`).doc();
    try {
      await db.runTransaction(async (tx) => {
        const freshPublicLead = await tx.get(publicLeadRef);
        if (!freshPublicLead.exists) {
          throw new HttpsError("not-found", "Public lead not found.");
        }
        const freshData = freshPublicLead.data() as { promotedLeadId?: string };
        if (freshData.promotedLeadId) {
          throw new HttpsError("already-exists", "Public lead was already promoted.");
        }

        tx.set(orgLeadRef, {
          title: sanitize(title),
          customerName: sanitize(publicLead.contactName || publicLead.companyName || "Kontakt"),
          customerEmail: publicLead.email ? sanitize(publicLead.email) : null,
          customerPhone: publicLead.phone ? sanitize(publicLead.phone) : null,
          notes: mergedNotes ? sanitize(mergedNotes) : null,
          source: "public_lead",
          sourceLeadId: payload.leadId,
          createdBy: req.auth!.uid,
          createdAt: FieldValue.serverTimestamp()
        });
        tx.set(
          publicLeadRef,
          {
            promotedToOrgId: payload.orgId,
            promotedLeadId: orgLeadRef.id,
            promotedAt: FieldValue.serverTimestamp(),
            promotedBy: req.auth!.uid,
            status: "qualified",
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      });
    } catch (e) {
      if (e instanceof HttpsError && e.code === "already-exists") {
        const current = await publicLeadRef.get();
        const promotedLeadId = current.data()?.promotedLeadId;
        if (promotedLeadId) {
          return { ok: true, orgLeadId: String(promotedLeadId), alreadyPromoted: true as const };
        }
      }
      throw e;
    }

    await db.collection("admin_audit_logs").add({
      actorUid: req.auth!.uid,
      action: "public_lead_promoted",
      target: { leadId: payload.leadId, orgId: payload.orgId, orgLeadId: orgLeadRef.id },
      at: FieldValue.serverTimestamp()
    });

    await writeAuditLog(db, payload.orgId, req.auth!.uid, "lead_created_from_public_lead", {
      sourceLeadId: payload.leadId,
      orgLeadId: orgLeadRef.id
    });

    return { ok: true, orgLeadId: orgLeadRef.id, alreadyPromoted: false as const };
  });
