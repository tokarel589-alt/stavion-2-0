import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import Stripe from "stripe";
import {
  CompletePaidRegistrationRequestSchema,
  CreateCheckoutSessionRequestSchema,
  GetCheckoutSessionStatusRequestSchema
} from "@stavion/shared";
import { assertAuth, assertRateLimit, writeAuditLog } from "./coreAccess.js";
import { STRIPE_API } from "./stripeConstants.js";
import {
  fetchPriceIdFromSubscription,
  getPriceIdFromCheckoutSession,
  normalizeOrgId,
  sanitize,
  unixToTimestamp
} from "./utils.js";

type SecretRef = ReturnType<typeof defineSecret>;

export type StripeCheckoutDeps = {
  db: Firestore;
  stripeApiKey: SecretRef;
};

/**
 * Callable endpoints: checkout session create/status and post-payment org creation (`completePaidRegistration`).
 */
export const makeStripeCheckoutCallables = ({ db, stripeApiKey }: StripeCheckoutDeps) => {
  const createCheckoutSession = onCall({ secrets: [stripeApiKey] }, async (req) => {
    const payload = CreateCheckoutSessionRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    if (payload.ownerUid !== req.auth!.uid) {
      throw new HttpsError("permission-denied", "ownerUid must match authenticated user.");
    }
    const existingOrg = await db.doc(`orgs/${payload.orgId}`).get();
    if (existingOrg.exists) {
      throw new HttpsError("already-exists", "Selected organization ID already exists.");
    }
    await assertRateLimit(db, "checkoutSession", req.auth!.uid);

    const stripe = new Stripe(stripeApiKey.value(), STRIPE_API);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: payload.priceId, quantity: 1 }],
      success_url: payload.successUrl,
      cancel_url: payload.cancelUrl,
      customer_email: sanitize(payload.companyEmail),
      metadata: {
        ownerUid: payload.ownerUid,
        companyName: sanitize(payload.companyName),
        orgId: normalizeOrgId(payload.orgId),
        contactName: payload.contactName ? sanitize(payload.contactName) : "",
        priceId: payload.priceId
      }
    });

    await db.doc(`stripe_pending_registrations/${session.id}`).set({
      sessionId: session.id,
      ownerUid: payload.ownerUid,
      orgId: normalizeOrgId(payload.orgId),
      companyName: sanitize(payload.companyName),
      contactName: payload.contactName ? sanitize(payload.contactName) : null,
      priceId: payload.priceId,
      registrationData: payload.registrationData ?? null,
      status: "created",
      createdAt: FieldValue.serverTimestamp()
    });

    return { sessionId: session.id, url: session.url };
  });

  const getCheckoutSessionStatus = onCall({ secrets: [stripeApiKey] }, async (req) => {
    const payload = GetCheckoutSessionStatusRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    const pending = await db.doc(`stripe_pending_registrations/${payload.sessionId}`).get();
    if (!pending.exists || pending.data()?.ownerUid !== req.auth!.uid) {
      throw new HttpsError("permission-denied", "Session is not accessible for this user.");
    }
    const stripe = new Stripe(stripeApiKey.value(), STRIPE_API);
    const session = await stripe.checkout.sessions.retrieve(payload.sessionId);
    return {
      sessionId: session.id,
      paymentStatus: session.payment_status,
      status: session.status
    };
  });

  const completePaidRegistration = onCall({ secrets: [stripeApiKey] }, async (req) => {
    const payload = CompletePaidRegistrationRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "completeRegistration", req.auth!.uid);

    const pendingRef = db.doc(`stripe_pending_registrations/${payload.sessionId}`);
    let orgId = "";
    await db.runTransaction(async (tx) => {
      const pending = await tx.get(pendingRef);
      if (!pending.exists) {
        throw new HttpsError("not-found", "Pending registration not found.");
      }
      const pendingData = pending.data() as {
        ownerUid: string;
        status: string;
        companyName: string;
        orgId?: string;
        contactName?: string;
        registrationData?: {
          company?: { ico?: string; dic?: string; phone?: string; website?: string; about?: string };
        };
      };
      if (pendingData.ownerUid !== req.auth!.uid) {
        throw new HttpsError("permission-denied", "Registration belongs to another account.");
      }
      if (pendingData.status !== "paid") {
        throw new HttpsError("failed-precondition", "Payment is not completed yet.");
      }
      orgId = pendingData.orgId ? normalizeOrgId(pendingData.orgId) : randomUUID();
      const orgRef = db.doc(`orgs/${orgId}`);
      const orgRefSnap = await tx.get(orgRef);
      if (orgRefSnap.exists) {
        throw new HttpsError("already-exists", "Organization already exists.");
      }
      tx.set(orgRef, {
        name: sanitize(pendingData.companyName),
        contactName: pendingData.contactName ? sanitize(pendingData.contactName) : null,
        ico: pendingData.registrationData?.company?.ico ? sanitize(pendingData.registrationData.company.ico) : null,
        dic: pendingData.registrationData?.company?.dic ? sanitize(pendingData.registrationData.company.dic) : null,
        phone: pendingData.registrationData?.company?.phone ? sanitize(pendingData.registrationData.company.phone) : null,
        website: pendingData.registrationData?.company?.website ? sanitize(pendingData.registrationData.company.website) : null,
        about: pendingData.registrationData?.company?.about ? sanitize(pendingData.registrationData.company.about) : null,
        billingState: "active",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
      tx.set(db.doc(`orgs/${orgId}/memberships/${req.auth!.uid}`), {
        uid: req.auth!.uid,
        role: "owner",
        status: "active",
        createdAt: FieldValue.serverTimestamp()
      });
      tx.update(pendingRef, {
        status: "completed",
        orgId,
        completedAt: FieldValue.serverTimestamp()
      });
    });

    try {
      const stripe = new Stripe(stripeApiKey.value(), STRIPE_API);
      const session = await stripe.checkout.sessions.retrieve(payload.sessionId, { expand: ["subscription"] });
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
      let priceId = getPriceIdFromCheckoutSession(session);
      if (!priceId && subscriptionId) {
        priceId = await fetchPriceIdFromSubscription(stripe, subscriptionId);
      }
      let trialEnd: ReturnType<typeof unixToTimestamp> = null;
      let subscriptionStatus = "active";
      if (session.subscription && typeof session.subscription !== "string") {
        const sub = session.subscription as Stripe.Subscription;
        subscriptionStatus = sub.status;
        trialEnd = unixToTimestamp(sub.trial_end);
      }
      await db.doc(`orgs/${orgId}`).set(
        {
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
          stripePriceId: priceId,
          stripeCheckoutSessionId: session.id,
          subscriptionStatus,
          trialEnd,
          trialActive: !!trialEnd,
          paidAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    } catch (e) {
      console.error("completePaidRegistration: Stripe sync failed", e);
    }

    await writeAuditLog(db, orgId, req.auth!.uid, "registration_completed", { sessionId: payload.sessionId });
    return { ok: true, orgId };
  });

  return { createCheckoutSession, getCheckoutSessionStatus, completePaidRegistration };
};
