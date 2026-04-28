import { describe, expect, it } from "vitest";
import { canMutateForBillingState } from "../src/orgAccessUtils.js";

describe("org access utils", () => {
  it("allows mutation for active or unset billing states", () => {
    expect(canMutateForBillingState(undefined)).toBe(true);
    expect(canMutateForBillingState(null)).toBe(true);
    expect(canMutateForBillingState("")).toBe(true);
    expect(canMutateForBillingState("active")).toBe(true);
    expect(canMutateForBillingState("past_due")).toBe(true);
  });

  it("blocks mutation for suspended or cancelled orgs", () => {
    expect(canMutateForBillingState("suspended")).toBe(false);
    expect(canMutateForBillingState("cancelled")).toBe(false);
  });
});
