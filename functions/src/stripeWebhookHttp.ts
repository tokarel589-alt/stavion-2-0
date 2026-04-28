import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import Stripe from "stripe";
import { STRIPE_API } from "./stripeConstants.js";
import { findOrgBySubscriptionId } from "./stripeOrgQueries.js";
import { getPriceIdFromInvoiceLine, getSubscriptionIdFromInvoice, unixToTimestamp } from "./utils.js";

type SecretRef = ReturnType<typeof defineSecret>;

export type StripeWebhookDeps = {
  db: Firestore;
  stripeApiKey: SecretRef;
  stripeWebhookSecret: SecretRef;
};

export const makeStripeWebhook = ({ db, stripeApiKey, stripeWebhookSecret }: StripeWebhookDeps) =>
  onRequest({ secrets: [stripeApiKey, stripeWebhookSecret] }, async (request, response) => {
    if (request.method !== "POST") {
      response.status(405).json({ error: "Method not allowed" });
      return;
    }
    const stripe = new Stripe(stripeApiKey.value(), STRIPE_API);
    const sig = request.headers["stripe-signature"];
    if (!sig || typeof sig !== "string") {
      response.status(400).json({ error: "Missing Stripe signature." });
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(request.rawBody, sig, stripeWebhookSecret.value());
    } catch {
      response.status(400).json({ error: "Invalid Stripe signature." });
      return;
    }

    const eventRef = db.doc(`stripe_events/${event.id}`);
    const eventSnap = await eventRef.get();
    if (eventSnap.exists) {
      response.status(200).json({ received: true, idempotent: true });
      return;
    }

    try {
      if (event.type === "checkout.session.completed") {
        const session = event.data.object as Stripe.Checkout.Session;
        await db.doc(`stripe_pending_registrations/${session.id}`).set(
          {
            status: "paid",
            paidAt: FieldValue.serverTimestamp(),
            stripeCustomerId: session.customer ?? null,
            stripeSubscriptionId: session.subscription ?? null
          },
          { merge: true }
        );
      }

      if (event.type === "invoice.paid") {
        const inv = event.data.object as Stripe.Invoice;
        const subStr = getSubscriptionIdFromInvoice(inv);
        if (subStr) {
          const orgRef = await findOrgBySubscriptionId(db, subStr);
          if (orgRef) {
            const line = inv.lines?.data?.[0];
            const priceId = getPriceIdFromInvoiceLine(line);
            const periodEnd = line?.period?.end ? unixToTimestamp(line.period.end) : null;
            await orgRef.set(
              {
                billingState: "active",
                subscriptionStatus: "active",
                stripePriceId: priceId,
                currentPeriodEnd: periodEnd,
                lastInvoiceId: inv.id,
                lastPaidAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp()
              },
              { merge: true }
            );
          }
        }
      }

      if (event.type === "invoice.payment_failed") {
        const inv = event.data.object as Stripe.Invoice;
        const subStr = getSubscriptionIdFromInvoice(inv);
        if (subStr) {
          const orgRef = await findOrgBySubscriptionId(db, subStr);
          if (orgRef) {
            await orgRef.set(
              {
                billingState: "past_due",
                subscriptionStatus: "payment_failed",
                lastFailedInvoiceId: inv.id,
                updatedAt: FieldValue.serverTimestamp()
              },
              { merge: true }
            );
          }
        }
      }

      if (event.type === "customer.subscription.deleted") {
        const sub = event.data.object as Stripe.Subscription;
        const orgRef = await findOrgBySubscriptionId(db, sub.id);
        if (orgRef) {
          await orgRef.set(
            {
              billingState: "cancelled",
              subscriptionStatus: "canceled",
              updatedAt: FieldValue.serverTimestamp()
            },
            { merge: true }
          );
        }
      }

      await eventRef.set({
        id: event.id,
        type: event.type,
        createdAt: FieldValue.serverTimestamp()
      });
    } catch (e) {
      console.error("stripeWebhook handler error", e);
      response.status(500).json({ error: "handler_failed" });
      return;
    }
    response.status(200).json({ received: true });
  });
