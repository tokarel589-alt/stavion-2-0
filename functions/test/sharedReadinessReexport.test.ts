import { describe, expect, it } from "vitest";
import {
  getPublicProfileReadinessErrors,
  normalizePublicProfileList,
  sanitizePublicProfileToken
} from "../src/publicCompanyProfileHelpers.js";

/** Ensures `@stavion/shared` resolves via the thin helpers re-export (Functions deploy bundle path). */
describe("publicCompanyProfileHelpers → @stavion/shared", () => {
  it("sanitizePublicProfileToken strips angle brackets", () => {
    expect(sanitizePublicProfileToken("  a<b> ")).toBe("ab");
  });

  it("normalizePublicProfileList dedupes case-insensitively", () => {
    expect(normalizePublicProfileList(["X", "x"])).toEqual(["X"]);
  });

  it("getPublicProfileReadinessErrors behaves like shared source", () => {
    expect(getPublicProfileReadinessErrors({}, { slug: "", locations: [], trades: [], visibilityState: "draft" }, null)).toContain(
      "Chybi nazev firmy."
    );
  });
});
