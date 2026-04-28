import type { Firestore } from "firebase-admin/firestore";

export const findOrgBySubscriptionId = async (db: Firestore, subscriptionId: string | null | undefined) => {
  if (!subscriptionId) return null;
  const snap = await db.collection("orgs").where("stripeSubscriptionId", "==", subscriptionId).limit(1).get();
  if (snap.empty) return null;
  return snap.docs[0].ref;
};
