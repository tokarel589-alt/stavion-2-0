import { describe, expect, it } from "vitest";
import {
  assessPublicLeadRisk,
  isAllowedPublicLeadStatusTransition,
  parseAllowedOrigins,
  parsePublicLeadBlocklist
} from "../src/publicLeadUtils.js";

describe("public lead utils", () => {
  it("parses allowed origins csv", () => {
    expect(parseAllowedOrigins("https://stavion.cz, http://localhost:5173 ,")).toEqual([
      "https://stavion.cz",
      "http://localhost:5173"
    ]);
  });

  it("parses public lead blocklist csv", () => {
    expect(parsePublicLeadBlocklist(" spam@example.com, BadDomain.cz ,,127.0.0.1 ")).toEqual([
      "spam@example.com",
      "baddomain.cz",
      "127.0.0.1"
    ]);
  });

  it("allows only valid lead status transitions", () => {
    expect(isAllowedPublicLeadStatusTransition("new", "contacted")).toBe(true);
    expect(isAllowedPublicLeadStatusTransition("qualified", "won")).toBe(true);
    expect(isAllowedPublicLeadStatusTransition("won", "new")).toBe(false);
  });

  it("marks suspicious lead as high risk", () => {
    const result = assessPublicLeadRisk(
      {
        email: "demo@mailinator.com",
        message: "Mrkni na https://spam.example",
        phone: ""
      },
      "198.51.100.10"
    );
    expect(result.riskLevel).toBe("high");
    expect(result.flags).toContain("disposable_email");
    expect(result.flags).toContain("message_contains_url");
  });
});
