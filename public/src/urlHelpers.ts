const DEFAULT_FUNCTIONS_BASE = "https://europe-west1-stavion.cloudfunctions.net";

/** Removes a single trailing slash from URL or path strings (env / CMS hygiene). */
export function stripTrailingSlash(input: string): string {
  return input.replace(/\/$/, "");
}

/** Trims; empty if missing or blank after trim; otherwise trailing slash stripped. */
export function normalizeOptionalBaseUrl(envValue: string | undefined): string {
  const v = envValue?.trim();
  if (!v) return "";
  return stripTrailingSlash(v);
}

/** Public site default when `VITE_FUNCTIONS_BASE_URL` is unset (Europe Functions URL). */
export function resolveFunctionsBaseUrl(envValue: string | undefined): string {
  const n = normalizeOptionalBaseUrl(envValue);
  return n || stripTrailingSlash(DEFAULT_FUNCTIONS_BASE);
}
