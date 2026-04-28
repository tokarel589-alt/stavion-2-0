import { describe, expect, it } from "vitest";
import {
  getPublicProfileReadinessErrors,
  normalizePublicProfileList,
  normalizePublicProfileListFromCommaField
} from "../src/publicProfileReadiness.js";

describe("getPublicProfileReadinessErrors", () => {
  it("flags missing org name, slug, locations, trades", () => {
    expect(
      getPublicProfileReadinessErrors(
        { name: "" },
        { slug: "", locations: [], trades: [], visibilityState: "draft" },
        { publicListing: true }
      )
    ).toEqual([
      "Chybi nazev firmy.",
      "Chybi verejna URL firmy.",
      "Vyplnte alespon jeden obor.",
      "Vyplnte alespon jednu lokalitu."
    ]);
  });

  it("requires publishing licence when visibility is published", () => {
    expect(
      getPublicProfileReadinessErrors(
        { name: "Firma A" },
        {
          slug: "firma-a",
          locations: ["Praha"],
          trades: ["TZB"],
          visibilityState: "published"
        },
        { publicListing: false }
      )
    ).toContain("Firma nema aktivni verejne publikovatelnou licenci.");
  });

  it("skips licence rule when entitlements are null", () => {
    expect(
      getPublicProfileReadinessErrors(
        { name: "Firma A" },
        {
          slug: "firma-a",
          locations: ["Praha"],
          trades: ["TZB"],
          visibilityState: "published"
        },
        null
      )
    ).toHaveLength(0);
  });
});

describe("normalizePublicProfileListFromCommaField", () => {
  it("matches duplicate-aware list normalization", () => {
    expect(normalizePublicProfileListFromCommaField(" Praha , praha , Brno ")).toEqual(["Praha", "Brno"]);
    expect(normalizePublicProfileList(["a", "b"])).toEqual(normalizePublicProfileListFromCommaField("a,b"));
  });
});
