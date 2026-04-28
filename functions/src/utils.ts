import { Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { basename, extname } from "node:path";
import Stripe from "stripe";

export const sanitize = (text: string) => text.trim().replace(/[<>]/g, "");

export const normalizeOrgId = (text: string) => sanitize(text).toLowerCase();

export const unixToTimestamp = (unixSeconds: number | null | undefined) => {
  if (!unixSeconds) return null;
  return Timestamp.fromMillis(unixSeconds * 1000);
};

export const safeStorageFileName = (name: string) => {
  const base = basename(name).slice(0, 180);
  const ext = extname(base);
  const stem = base.slice(0, base.length - ext.length) || "file";
  return `${stem.replace(/[^a-zA-Z0-9._-]/g, "_")}${ext.replace(/[^a-zA-Z0-9.]/g, "") || ""}`;
};

/** Stripe Invoice (novější API) — subscription je v `parent.subscription_details` nebo na řádku faktury. */
export const getSubscriptionIdFromInvoice = (inv: Stripe.Invoice): string | null => {
  const parent = inv.parent;
  if (parent?.type === "subscription_details" && parent.subscription_details) {
    const s = parent.subscription_details.subscription;
    return typeof s === "string" ? s : s.id;
  }
  const line0 = inv.lines?.data?.[0];
  if (line0?.subscription) {
    const s = line0.subscription;
    return typeof s === "string" ? s : s.id;
  }
  return null;
};

export const getPriceIdFromInvoiceLine = (line: Stripe.InvoiceLineItem | undefined): string | null => {
  if (!line?.pricing?.price_details) return null;
  return line.pricing.price_details.price ?? null;
};

/** Preferred order: Checkout metadata `priceId`, then first subscription item price (expanded session). */
export const getPriceIdFromCheckoutSession = (session: Stripe.Checkout.Session): string | null => {
  const fromMeta = session.metadata?.priceId?.trim();
  if (fromMeta) return fromMeta;
  const subRaw = session.subscription;
  if (!subRaw || typeof subRaw === "string") return null;
  const sub = subRaw as Stripe.Subscription;
  const p = sub.items?.data?.[0]?.price;
  if (!p) return null;
  return typeof p === "string" ? p : p.id;
};

export const fetchPriceIdFromSubscription = async (
  stripe: Stripe,
  subscriptionId: string
): Promise<string | null> => {
  const sub = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ["items.data.price"]
  });
  const p = sub.items?.data?.[0]?.price;
  if (!p) return null;
  return typeof p === "string" ? p : p.id;
};

export const sanitizeRateLimitSubject = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._:-]/g, "_")
    .slice(0, 120) || "unknown";

export const extractClientIp = (forwardedForHeader: string | string[] | undefined, fallbackIp?: string) => {
  const forwardedRaw = Array.isArray(forwardedForHeader) ? forwardedForHeader[0] : forwardedForHeader;
  const firstForwarded = forwardedRaw?.split(",")[0]?.trim();
  const ip = firstForwarded || fallbackIp || "unknown";
  return sanitizeRateLimitSubject(ip);
};

export const makePublicLeadFingerprint = (email: string, message: string) => {
  const normalized = `${sanitize(email).toLowerCase()}|${sanitize(message).toLowerCase()}`;
  return createHash("sha256").update(normalized).digest("hex").slice(0, 32);
};
