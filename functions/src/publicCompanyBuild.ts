import {
  deriveOrgEntitlements,
  getPublicProfileReadinessErrors,
  normalizePublicProfileList
} from "./publicCompanyUtils.js";
import { getStripePriceLicenseMap } from "./stripeLicenseConfig.js";

export { setPublicApiCors } from "./publicApiCors.js";

export const buildPublicCompanyResponse = (orgId: string, org: Record<string, unknown>) => {
  const profile = (org.publicProfile ?? {}) as Record<string, unknown>;
  const entitlements = deriveOrgEntitlements(org, { priceLicenseMap: getStripePriceLicenseMap() });
  const locations = normalizePublicProfileList(Array.isArray(profile.locations) ? (profile.locations as string[]) : []);
  const trades = normalizePublicProfileList(Array.isArray(profile.trades) ? (profile.trades as string[]) : []);
  const certifications = normalizePublicProfileList(
    Array.isArray(profile.certifications) ? (profile.certifications as string[]) : []
  );
  const partnerBadges = normalizePublicProfileList(Array.isArray(profile.partnerBadges) ? (profile.partnerBadges as string[]) : []);
  const portfolioProjects = Array.isArray(profile.portfolioProjects)
    ? (profile.portfolioProjects as Array<Record<string, unknown>>)
        .map((item) => ({
          title: String(item.title ?? "").trim(),
          location: String(item.location ?? "").trim(),
          summary: String(item.summary ?? "").trim()
        }))
        .filter((item) => item.title)
        .slice(0, 6)
    : [];
  const galleryImageUrls = Array.isArray(profile.galleryImageUrls)
    ? (profile.galleryImageUrls as string[]).map((item) => String(item).trim()).filter(Boolean).slice(0, 6)
    : [];
  const visibilityState = String(profile.visibilityState ?? "draft") === "published" ? "published" : "draft";
  const readinessErrors = getPublicProfileReadinessErrors(
    org,
    {
      slug: String(profile.slug ?? ""),
      locations,
      trades,
      visibilityState
    },
    entitlements
  );

  return {
    orgId,
    slug: String(profile.slug ?? ""),
    name: String(org.name ?? ""),
    contactName: org.contactName ? String(org.contactName) : null,
    ico: org.ico ? String(org.ico) : null,
    headline: String(profile.headline ?? ""),
    aboutShort: String(profile.aboutShort ?? ""),
    locations,
    trades,
    certifications,
    partnerBadges,
    referenceNote: String(profile.referenceNote ?? ""),
    portfolioProjects,
    galleryImageUrls,
    publicEmail: profile.publicEmail ? String(profile.publicEmail) : null,
    publicPhone: profile.publicPhone ? String(profile.publicPhone) : null,
    publicWebsite: profile.publicWebsite ? String(profile.publicWebsite) : null,
    visibilityState,
    readinessErrors,
    publicReady: readinessErrors.length === 0,
    listedPublicly: visibilityState === "published" && readinessErrors.length === 0 && entitlements.publicListing,
    entitlements,
    updatedAt: profile.updatedAt ?? org.updatedAt ?? null
  };
};
