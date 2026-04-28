import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import {
  extractClientIp,
  getPriceIdFromCheckoutSession,
  getPriceIdFromInvoiceLine,
  getSubscriptionIdFromInvoice,
  makePublicLeadFingerprint,
  normalizeOrgId,
  sanitizeRateLimitSubject,
  safeStorageFileName,
  sanitize,
  unixToTimestamp
} from "../src/utils.js";

describe("functions utils", () => {
  it("sanitizes and normalizes org id", () => {
    expect(sanitize(" <Firma> ")).toBe("Firma");
    expect(normalizeOrgId(" Firma-A ")).toBe("firma-a");
  });

  it("keeps safe file name and strips dangerous chars", () => {
    expect(safeStorageFileName("../../faktura 2026?.pdf")).toBe("faktura_2026_.pdf");
    expect(safeStorageFileName("")).toBe("file");
  });

  it("converts unix timestamp to firestore timestamp", () => {
    const ts = unixToTimestamp(1_700_000_000);
    expect(ts?.toMillis()).toBe(1_700_000_000_000);
    expect(unixToTimestamp(null)).toBeNull();
  });

  it("extracts subscription id from invoice parent", () => {
    const invoice = {
      parent: {
        type: "subscription_details",
        subscription_details: {
          subscription: "sub_123"
        }
      }
    } as unknown as Stripe.Invoice;
    expect(getSubscriptionIdFromInvoice(invoice)).toBe("sub_123");
  });

  it("extracts price id from invoice line", () => {
    const line = {
      pricing: {
        price_details: {
          price: "price_123"
        }
      }
    } as unknown as Stripe.InvoiceLineItem;
    expect(getPriceIdFromInvoiceLine(line)).toBe("price_123");
  });

  it("reads price id from checkout metadata first", () => {
    const session = {
      metadata: { priceId: "price_meta" },
      subscription: {
        items: { data: [{ price: { id: "price_sub" } }] }
      }
    } as unknown as Stripe.Checkout.Session;
    expect(getPriceIdFromCheckoutSession(session)).toBe("price_meta");
  });

  it("falls back to expanded subscription item price id", () => {
    const session = {
      metadata: {},
      subscription: {
        items: { data: [{ price: { id: "price_from_sub" } }] }
      }
    } as unknown as Stripe.Checkout.Session;
    expect(getPriceIdFromCheckoutSession(session)).toBe("price_from_sub");
  });

  it("accepts price id string on subscription item", () => {
    const session = {
      subscription: {
        items: { data: [{ price: "price_string" }] }
      }
    } as unknown as Stripe.Checkout.Session;
    expect(getPriceIdFromCheckoutSession(session)).toBe("price_string");
  });

  it("sanitizes rate limit subject", () => {
    expect(sanitizeRateLimitSubject(" 2001:db8::1 ")).toBe("2001:db8::1");
    expect(sanitizeRateLimitSubject("abc/../\\:x")).toBe("abc_..__:x");
  });

  it("extracts client ip from forwarded header first value", () => {
    const ip = extractClientIp("198.51.100.10, 10.0.0.1", "127.0.0.1");
    expect(ip).toBe("198.51.100.10");
  });

  it("creates stable public lead fingerprint", () => {
    const a = makePublicLeadFingerprint(" A@Example.com ", "Chci DEMO");
    const b = makePublicLeadFingerprint("a@example.com", "chci demo");
    expect(a).toBe(b);
    expect(a).toHaveLength(32);
  });
});
