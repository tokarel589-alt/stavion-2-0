import { describe, expect, it } from "vitest";
import { deriveOrgEntitlements, parseStripePriceLicenseMap } from "../src/publicCompanyUtils.js";

describe("public company entitlement utils", () => {
  it("maps founder and preorder offers to full license modules", () => {
    const founder = deriveOrgEntitlements({
      billingState: "active",
      stripePriceId: "price_founder_launch"
    });
    const preorder = deriveOrgEntitlements({
      billingState: "active",
      stripePriceId: "price_preorder_full"
    });

    expect(founder.plan).toBe("full");
    expect(founder.offer).toBe("founder");
    expect(founder.invoicing).toBe(true);
    expect(preorder.plan).toBe("full");
    expect(preorder.offer).toBe("preorder");
    expect(preorder.diary).toBe(true);
  });

  it("separates licensed modules from billing availability", () => {
    const entitlements = deriveOrgEntitlements({
      billingState: "cancelled",
      licensePlan: "full"
    });

    expect(entitlements.licenseModules.invoicing).toBe(true);
    expect(entitlements.invoicing).toBe(false);
    expect(entitlements.billingAllowsWorkspace).toBe(false);
    expect(entitlements.billingAllowsPublicListing).toBe(false);
  });

  it("uses explicit license fields over price heuristics", () => {
    const entitlements = deriveOrgEntitlements({
      billingState: "active",
      licensePlan: "basic",
      licenseOffer: "standard",
      stripePriceId: "price_full_founder"
    });

    expect(entitlements.plan).toBe("basic");
    expect(entitlements.offer).toBe("standard");
    expect(entitlements.source).toBe("explicit");
    expect(entitlements.licenseModules.invoicing).toBe(false);
  });

  it("parses stripe price license map JSON", () => {
    const map = parseStripePriceLicenseMap(
      JSON.stringify({
        price_test_basic: { plan: "basic", offer: "standard" },
        price_IGNORED: { plan: "bad", offer: "standard" },
        " Price_Mixed ": { plan: "full", offer: "founder" }
      })
    );
    expect(map.price_test_basic).toEqual({ plan: "basic", offer: "standard" });
    expect(map.price_mixed).toEqual({ plan: "full", offer: "founder" });
    expect(map.price_ignored).toBeUndefined();
  });

  it("prefers configured price map over substring heuristics", () => {
    const map = parseStripePriceLicenseMap(
      JSON.stringify({ price_acme_basic: { plan: "basic", offer: "standard" } })
    );
    const entitlements = deriveOrgEntitlements(
      {
        billingState: "active",
        stripePriceId: "price_acme_basic"
      },
      { priceLicenseMap: map }
    );
    expect(entitlements.plan).toBe("basic");
    expect(entitlements.source).toBe("price_map");
    expect(entitlements.licenseModules.invoicing).toBe(false);
  });
});
