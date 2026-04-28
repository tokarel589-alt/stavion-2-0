import type { Firestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { makeStripeCheckoutCallables } from "./stripeCheckoutCallables.js";
import { makeStripeWebhook } from "./stripeWebhookHttp.js";

type SecretRef = ReturnType<typeof defineSecret>;

type StripeBillingDeps = {
  db: Firestore;
  stripeApiKey: SecretRef;
  stripeWebhookSecret: SecretRef;
};

export const createStripeBillingHandlers = ({ db, stripeApiKey, stripeWebhookSecret }: StripeBillingDeps) => {
  const checkout = makeStripeCheckoutCallables({ db, stripeApiKey });
  const stripeWebhook = makeStripeWebhook({ db, stripeApiKey, stripeWebhookSecret });
  return {
    ...checkout,
    stripeWebhook
  };
};
