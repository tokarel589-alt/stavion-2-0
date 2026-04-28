import { describe, expect, it } from "vitest";
import {
  normalizePublicProfileList,
  sanitizePublicProfileToken
} from "../src/publicProfileReadiness.js";

describe("sanitizePublicProfileToken", () => {
  it("trims and strips angle brackets", () => {
    expect(sanitizePublicProfileToken("  x<y>z  ")).toBe("xyz");
  });

  it("returns empty for whitespace-only", () => {
    expect(sanitizePublicProfileToken(" \t ")).toBe("");
  });
});

describe("normalizePublicProfileList", () => {
  it("dedupes case-insensitively and preserves first casing", () => {
    expect(normalizePublicProfileList(["Praha", "  praha ", "Brno"])).toEqual(["Praha", "Brno"]);
  });

  it("caps length at 20 entries", () => {
    const items = Array.from({ length: 25 }, (_, i) => `x${i}`);
    expect(normalizePublicProfileList(items)).toHaveLength(20);
  });
});
