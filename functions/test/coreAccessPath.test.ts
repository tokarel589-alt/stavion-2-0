import { describe, expect, it } from "vitest";
import { assertObjectPathForOrg } from "../src/coreAccess.js";

describe("assertObjectPathForOrg", () => {
  it("allows storage path under the org prefix", () => {
    expect(() => assertObjectPathForOrg("firmax", "orgs/firmax/projects/p1/docs/o1/a.pdf")).not.toThrow();
  });

  it("rejects path for a different org id", () => {
    expect(() => assertObjectPathForOrg("firmax", "orgs/other/projects/p1/docs/o1/a.pdf")).toThrow();
  });

  it("rejects path without orgs/ prefix", () => {
    expect(() => assertObjectPathForOrg("firmax", "bucket/firmax/x")).toThrow();
  });
});
