/** Same stripping as Firebase `sanitize` for profile tokens — keeps client/server lists aligned. */
export const sanitizePublicProfileToken = (text: string) => text.trim().replace(/[<>]/g, "");

const normalizeToken = (value: string) => value.trim().toLowerCase();

export const normalizePublicProfileList = (items: string[]) => {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of items) {
    const trimmed = sanitizePublicProfileToken(item).trim();
    if (!trimmed) continue;
    const key = normalizeToken(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
  }
  return normalized.slice(0, 20);
};

export const makePublicProfileKeys = (items: string[]) => normalizePublicProfileList(items).map(normalizeToken);

/** Raw comma-separated field (form or CSV paste) → same list shape as Cloud Functions after save. */
export const normalizePublicProfileListFromCommaField = (value: string) =>
  normalizePublicProfileList(value.split(",").map((item) => item.trim()).filter(Boolean));

export type PublicProfileReadinessEntitlements = {
  publicListing: boolean;
};

export const getPublicProfileReadinessErrors = (
  org: Record<string, unknown>,
  profile: {
    slug: string;
    locations: string[];
    trades: string[];
    visibilityState: "draft" | "published";
  },
  /** When `null` (entitlements still loading), the licence rule is skipped. */
  entitlements: PublicProfileReadinessEntitlements | null
) => {
  const errors: string[] = [];
  const orgName = String(org.name ?? "").trim();
  if (!orgName) {
    errors.push("Chybi nazev firmy.");
  }
  if (!profile.slug.trim()) {
    errors.push("Chybi verejna URL firmy.");
  }
  if (profile.trades.length === 0) {
    errors.push("Vyplnte alespon jeden obor.");
  }
  if (profile.locations.length === 0) {
    errors.push("Vyplnte alespon jednu lokalitu.");
  }
  if (entitlements && profile.visibilityState === "published" && !entitlements.publicListing) {
    errors.push("Firma nema aktivni verejne publikovatelnou licenci.");
  }
  return errors;
};
