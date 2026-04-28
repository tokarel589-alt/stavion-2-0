import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { AcceptInviteRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, writeAuditLog } from "./coreAccess.js";
import { deriveOrgEntitlements } from "./publicCompanyUtils.js";
import { getStripePriceLicenseMap } from "./stripeLicenseConfig.js";

export const makeAcceptInvite = (db: Firestore) =>
  onCall(async (req) => {
    const payload = AcceptInviteRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "acceptInvite", req.auth!.uid);
    const tokenEmail = req.auth?.token?.email;
    if (!tokenEmail) {
      throw new HttpsError("failed-precondition", "Účet musí mít e-mail (např. přihlášení přes Google).");
    }
    const userEmail = tokenEmail.toLowerCase().trim();

    const memRef = db.doc(`orgs/${payload.orgId}/memberships/${req.auth!.uid}`);
    const inviteRef = db.doc(`orgs/${payload.orgId}/invites/${payload.inviteId}`);

    let didJoin = false;
    await db.runTransaction(async (tx) => {
      const mSnap = await tx.get(memRef);
      if (mSnap.exists) {
        return;
      }
      const orgRef = db.doc(`orgs/${payload.orgId}`);
      const orgSnap = await tx.get(orgRef);
      if (!orgSnap.exists) {
        throw new HttpsError("not-found", "Organizace neexistuje.");
      }
      const orgData = orgSnap.data() as Record<string, unknown>;
      const inviteEntitlements = deriveOrgEntitlements(orgData, { priceLicenseMap: getStripePriceLicenseMap() });
      if (!inviteEntitlements.team) {
        throw new HttpsError("failed-precondition", "Organizace nemá aktivní modul týmu.");
      }
      const invSnap = await tx.get(inviteRef);
      if (!invSnap.exists) {
        throw new HttpsError("not-found", "Pozvánka neexistuje.");
      }
      const inv = invSnap.data() as { email: string; status: string; role: string };
      if (inv.status !== "pending") {
        throw new HttpsError("failed-precondition", "Pozvánka už není platná.");
      }
      if (inv.email.toLowerCase().trim() !== userEmail) {
        throw new HttpsError("permission-denied", "Tato pozvánka je pro jiný e-mail.");
      }
      if (inv.role === "owner") {
        throw new HttpsError("invalid-argument", "Neplatná role v pozvánce.");
      }
      tx.set(memRef, {
        uid: req.auth!.uid,
        role: inv.role,
        status: "active",
        createdAt: FieldValue.serverTimestamp()
      });
      tx.update(inviteRef, {
        status: "accepted",
        acceptedAt: FieldValue.serverTimestamp(),
        acceptedBy: req.auth!.uid
      });
      didJoin = true;
    });

    if (!didJoin) {
      return { ok: true, orgId: payload.orgId, alreadyMember: true as const };
    }

    await writeAuditLog(db, payload.orgId, req.auth!.uid, "invite_accepted", { inviteId: payload.inviteId });
    return { ok: true, orgId: payload.orgId, alreadyMember: false as const };
  });
