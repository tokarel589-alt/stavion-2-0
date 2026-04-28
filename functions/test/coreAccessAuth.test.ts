import { describe, expect, it } from "vitest";
import { HttpsError } from "firebase-functions/v2/https";
import { assertAuth, assertPlatformAdmin } from "../src/coreAccess.js";

describe("assertAuth", () => {
  it("throws unauthenticated when uid is missing", () => {
    try {
      assertAuth(undefined);
      expect.fail("expected throw");
    } catch (e) {
      expect(e).toBeInstanceOf(HttpsError);
      expect((e as HttpsError).code).toBe("unauthenticated");
    }
  });

  it("passes when uid is set", () => {
    expect(() => assertAuth("uid_123")).not.toThrow();
  });
});

describe("assertPlatformAdmin", () => {
  it("requires uid (unauthenticated)", () => {
    try {
      assertPlatformAdmin(null);
      expect.fail("expected throw");
    } catch (e) {
      expect(e).toBeInstanceOf(HttpsError);
      expect((e as HttpsError).code).toBe("unauthenticated");
    }
  });

  it("requires stavion_admin claim", () => {
    try {
      assertPlatformAdmin({ uid: "u1", token: {} });
      expect.fail("expected throw");
    } catch (e) {
      expect(e).toBeInstanceOf(HttpsError);
      expect((e as HttpsError).code).toBe("permission-denied");
    }
  });

  it("passes with admin claim", () => {
    expect(() =>
      assertPlatformAdmin({
        uid: "u1",
        token: { stavion_admin: true }
      })
    ).not.toThrow();
  });
});
