import { describe, expect, it } from "vitest";
import { normalizeOptionalBaseUrl, resolveFunctionsBaseUrl, stripTrailingSlash } from "./urlHelpers";

describe("stripTrailingSlash", () => {
  it("removes one trailing slash", () => {
    expect(stripTrailingSlash("https://example.com/")).toBe("https://example.com");
  });

  it("leaves strings without trailing slash", () => {
    expect(stripTrailingSlash("https://example.com")).toBe("https://example.com");
  });

  it("handles empty string", () => {
    expect(stripTrailingSlash("")).toBe("");
  });
});

describe("normalizeOptionalBaseUrl", () => {
  it("returns empty for undefined", () => {
    expect(normalizeOptionalBaseUrl(undefined)).toBe("");
  });

  it("returns empty for whitespace-only", () => {
    expect(normalizeOptionalBaseUrl("  \t  ")).toBe("");
  });

  it("strips trailing slash after trim", () => {
    expect(normalizeOptionalBaseUrl(" https://app.stavion.cz/ ")).toBe("https://app.stavion.cz");
  });
});

describe("resolveFunctionsBaseUrl", () => {
  it("uses project default when env is missing", () => {
    expect(resolveFunctionsBaseUrl(undefined)).toBe("https://europe-west1-stavion.cloudfunctions.net");
  });

  it("respects explicit env without trailing slash", () => {
    expect(resolveFunctionsBaseUrl("https://europe-west1-other.cloudfunctions.net")).toBe(
      "https://europe-west1-other.cloudfunctions.net"
    );
  });

  it("strips trailing slash on explicit env", () => {
    expect(resolveFunctionsBaseUrl("https://europe-west1-other.cloudfunctions.net/")).toBe(
      "https://europe-west1-other.cloudfunctions.net"
    );
  });
});
