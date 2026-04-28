import type { DeriveOrgEntitlementsOptions, OrgEntitlements, StripePriceLicenseMap } from "./publicCompanyTypes.js";

const LICENSE_MODULES = {
  basic: {
    publicListing: true,
    crmCore: true,
    team: true,
    documents: true,
    invoicing: false,
    diary: false,
    protocols: false,
    worklogs: false,
    analytics: false
  },
  full: {
    publicListing: true,
    crmCore: true,
    team: true,
    documents: true,
    invoicing: true,
    diary: true,
    protocols: true,
    worklogs: true,
    analytics: true
  }
} as const;

export const parseStripePriceLicenseMap = (raw: string): StripePriceLicenseMap => {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: StripePriceLicenseMap = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      const k = key.trim().toLowerCase();
      if (!k || !val || typeof val !== "object" || Array.isArray(val)) continue;
      const rec = val as Record<string, unknown>;
      const plan = String(rec.plan ?? "").toLowerCase();
      const offer = String(rec.offer ?? "").toLowerCase();
      if (plan !== "basic" && plan !== "full") continue;
      if (offer !== "standard" && offer !== "founder" && offer !== "preorder") continue;
      out[k] = {
        plan,
        offer
      };
    }
    return out;
  } catch {
    return {};
  }
};

export const deriveOrgEntitlements = (
  org: Record<string, unknown>,
  opts?: DeriveOrgEntitlementsOptions
): OrgEntitlements => {
  const priceLicenseMap = opts?.priceLicenseMap ?? {};
  const billingState = String(org.billingState ?? "").toLowerCase();
  const explicitPlan = String(org.licensePlan ?? "").toLowerCase();
  const explicitOffer = String(org.licenseOffer ?? "").toLowerCase();
  const priceIdNorm = String(org.stripePriceId ?? "").trim().toLowerCase();

  let plan: OrgEntitlements["plan"] = "basic";
  let offer: OrgEntitlements["offer"] = "standard";
  type Src = OrgEntitlements["source"] | "unset";
  let planSource: Src = "unset";
  let offerSource: Src = "unset";

  if (explicitPlan === "full" || explicitPlan === "basic") {
    plan = explicitPlan as OrgEntitlements["plan"];
    planSource = "explicit";
  }

  if (explicitOffer === "founder" || explicitOffer === "preorder" || explicitOffer === "standard") {
    offer = explicitOffer as OrgEntitlements["offer"];
    offerSource = "explicit";
  }

  const mapped = priceIdNorm ? priceLicenseMap[priceIdNorm] : undefined;
  if (mapped) {
    if (planSource === "unset") {
      plan = mapped.plan;
      planSource = "price_map";
    }
    if (offerSource === "unset") {
      offer = mapped.offer;
      offerSource = "price_map";
    }
  }

  if (planSource === "unset") {
    if (priceIdNorm.includes("full")) {
      plan = "full";
      planSource = "price_id";
    }
  }

  if (offerSource === "unset") {
    if (priceIdNorm.includes("founder")) {
      offer = "founder";
      offerSource = "price_id";
      if (planSource === "unset") {
        plan = "full";
        planSource = "price_id";
      }
    } else if (priceIdNorm.includes("preorder")) {
      offer = "preorder";
      offerSource = "price_id";
      if (planSource === "unset") {
        plan = "full";
        planSource = "price_id";
      }
    }
  }

  const source: OrgEntitlements["source"] =
    planSource === "explicit" || offerSource === "explicit"
      ? "explicit"
      : planSource === "price_map" || offerSource === "price_map"
        ? "price_map"
        : planSource === "price_id" || offerSource === "price_id"
          ? "price_id"
          : "default";

  const licenseModules = LICENSE_MODULES[plan];
  const billingAllowsWorkspace = billingState === "" || billingState === "active" || billingState === "past_due";
  const billingAllowsPublicListing = billingState === "active";

  return {
    plan,
    offer,
    source,
    billingAllowsWorkspace,
    billingAllowsPublicListing,
    licenseModules,
    publicListing: licenseModules.publicListing && billingAllowsPublicListing,
    crmCore: licenseModules.crmCore && billingAllowsWorkspace,
    team: licenseModules.team && billingAllowsWorkspace,
    documents: licenseModules.documents && billingAllowsWorkspace,
    invoicing: licenseModules.invoicing && billingAllowsWorkspace,
    diary: licenseModules.diary && billingAllowsWorkspace,
    protocols: licenseModules.protocols && billingAllowsWorkspace,
    worklogs: licenseModules.worklogs && billingAllowsWorkspace,
    analytics: licenseModules.analytics && billingAllowsWorkspace
  };
};
