import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { sanitizeRateLimitSubject } from "./utils.js";
import { canMutateForBillingState } from "./orgAccessUtils.js";

export const assertAuth = (uid?: string) => {
  if (!uid) {
    throw new HttpsError("unauthenticated", "Sign in is required.");
  }
};

export const assertRateLimit = async (db: Firestore, scope: string, uid: string) => {
  const subject = sanitizeRateLimitSubject(uid);
  const bucket = `${scope}:${subject}:${new Date().toISOString().slice(0, 16)}`;
  const ref = db.collection("_rate_limits").doc(bucket);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data()?.count ?? 0) : 0;
    if (count > 60) {
      throw new HttpsError("resource-exhausted", "Too many requests, please retry shortly.");
    }
    tx.set(
      ref,
      {
        count: count + 1,
        updatedAt: FieldValue.serverTimestamp(),
        ttlAt: Date.now() + 1000 * 60 * 20
      },
      { merge: true }
    );
  });
};

export const getOrgMembership = async (db: Firestore, orgId: string, uid: string) => {
  const snap = await db.doc(`orgs/${orgId}/memberships/${uid}`).get();
  if (!snap.exists) {
    throw new HttpsError("permission-denied", "User is not a member of this organization.");
  }
  const data = snap.data() as { role: string; status: string };
  if (data.status !== "active") {
    throw new HttpsError("permission-denied", "Membership is not active.");
  }
  return data;
};

export const requireOrgRole = async (db: Firestore, orgId: string, uid: string, roles: string[]) => {
  const membership = await getOrgMembership(db, orgId, uid);
  if (!roles.includes(membership.role)) {
    throw new HttpsError("permission-denied", "Not enough permissions for this operation.");
  }
  const orgSnap = await db.doc(`orgs/${orgId}`).get();
  if (!orgSnap.exists) {
    throw new HttpsError("not-found", "Organization not found.");
  }
  const billingState = orgSnap.data()?.billingState;
  if (!canMutateForBillingState(billingState)) {
    throw new HttpsError(
      "failed-precondition",
      `Organization is not allowed to mutate data while billingState is ${String(billingState)}.`
    );
  }
};

export const writeAuditLog = async (
  db: Firestore,
  orgId: string,
  actorUid: string,
  action: string,
  target: Record<string, unknown>
) => {
  await db.collection(`orgs/${orgId}/audit_logs`).add({
    actorUid,
    action,
    target,
    at: FieldValue.serverTimestamp()
  });
};

export const assertPlatformAdmin = (auth: { uid?: string; token?: Record<string, unknown> } | null | undefined) => {
  assertAuth(auth?.uid);
  if (!auth?.token || !auth.token["stavion_admin"]) {
    throw new HttpsError("permission-denied", "Admin claim is required.");
  }
};

export const assertObjectPathForOrg = (orgId: string, objectPath: string) => {
  const prefix = `orgs/${orgId}/`;
  if (!objectPath.startsWith(prefix)) {
    throw new HttpsError("invalid-argument", "Invalid storage path.");
  }
};
