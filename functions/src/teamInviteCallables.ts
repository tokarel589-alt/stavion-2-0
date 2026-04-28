import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { InviteMemberRequestSchema, UpdateMembershipRoleRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import { sanitize } from "./utils.js";

export const makeInviteMember = (db: Firestore) =>
  onCall(async (req) => {
    const payload = InviteMemberRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "inviteMember", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "team");

    const inviteId = randomUUID();
    await db.doc(`orgs/${payload.orgId}/invites/${inviteId}`).set({
      email: sanitize(payload.email),
      role: payload.role,
      invitedBy: req.auth!.uid,
      createdAt: FieldValue.serverTimestamp(),
      status: "pending"
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "member_invited", { inviteId, role: payload.role });
    return { inviteId };
  });

export const makeUpdateMembershipRole = (db: Firestore) =>
  onCall(async (req) => {
    const payload = UpdateMembershipRoleRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "updateMembershipRole", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "team");

    const memberRef = db.doc(`orgs/${payload.orgId}/memberships/${payload.targetUid}`);
    await memberRef.update({
      role: payload.role,
      updatedAt: FieldValue.serverTimestamp()
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "membership_role_updated", {
      targetUid: payload.targetUid,
      role: payload.role
    });
    return { ok: true };
  });
