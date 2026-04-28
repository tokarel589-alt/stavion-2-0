import { describe, expect, it } from "vitest";
import {
  BaseOrgRequestSchema,
  CreateLeadRequestSchema,
  getPublicProfileReadinessErrors,
  normalizePublicProfileList,
  OrgRoleSchema,
  SubmitPublicLeadRequestSchema
} from "../src/index.js";

describe("@stavion/shared index barrel", () => {
  it("exports orgCommon-derived schema (BaseOrg)", () => {
    const parsed = BaseOrgRequestSchema.parse({ orgId: "firm_abc_def" });
    expect(parsed.orgId).toBe("firm_abc_def");
  });

  it("exports OrgRoleSchema", () => {
    expect(OrgRoleSchema.safeParse("worker").success).toBe(true);
  });

  it("exports CRM lead schema", () => {
    const parsed = CreateLeadRequestSchema.parse({
      orgId: "org_exportsmoke12",
      title: "Test",
      customerName: "Test User"
    });
    expect(parsed.title).toBe("Test");
  });

  it("exports public profile readiness helpers from barrel", () => {
    expect(normalizePublicProfileList(["Praha", "  praha "])).toEqual(["Praha"]);
    expect(
      getPublicProfileReadinessErrors(
        { name: "A" },
        { slug: "a", locations: ["x"], trades: ["y"], visibilityState: "draft" },
        { publicListing: true }
      )
    ).toHaveLength(0);
  });

  it("exports inbound public lead schema", () => {
    const parsed = SubmitPublicLeadRequestSchema.parse({
      companyName: "Firma s.r.o.",
      contactName: "Kontakt",
      email: "a@b.cz",
      message: "Dlouha zprava pro test.",
      consent: true
    });
    expect(parsed.email).toBe("a@b.cz");
  });
});
