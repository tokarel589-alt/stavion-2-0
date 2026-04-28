export type StripePriceLicenseMap = Record<
  string,
  { plan: "basic" | "full"; offer: "standard" | "founder" | "preorder" }
>;

export type OrgEntitlements = {
  plan: "basic" | "full";
  offer: "standard" | "founder" | "preorder";
  source: "explicit" | "price_map" | "price_id" | "default";
  billingAllowsWorkspace: boolean;
  billingAllowsPublicListing: boolean;
  licenseModules: {
    publicListing: boolean;
    crmCore: boolean;
    team: boolean;
    documents: boolean;
    invoicing: boolean;
    diary: boolean;
    protocols: boolean;
    worklogs: boolean;
    analytics: boolean;
  };
  publicListing: boolean;
  crmCore: boolean;
  team: boolean;
  documents: boolean;
  invoicing: boolean;
  diary: boolean;
  protocols: boolean;
  worklogs: boolean;
  analytics: boolean;
};

export type DeriveOrgEntitlementsOptions = {
  priceLicenseMap?: StripePriceLicenseMap;
};
