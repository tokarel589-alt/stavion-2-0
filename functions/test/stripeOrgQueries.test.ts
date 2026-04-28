import { describe, expect, it } from "vitest";
import type { Firestore } from "firebase-admin/firestore";
import { findOrgBySubscriptionId } from "../src/stripeOrgQueries.js";

describe("findOrgBySubscriptionId", () => {
  it("returns null without hitting Firestore when subscription id is falsy", async () => {
    const db = {
      collection() {
        throw new Error("collection should not be called");
      }
    } as unknown as Firestore;

    expect(await findOrgBySubscriptionId(db, null)).toBeNull();
    expect(await findOrgBySubscriptionId(db, undefined)).toBeNull();
    expect(await findOrgBySubscriptionId(db, "")).toBeNull();
  });

  it("returns null when no org matches", async () => {
    const db = {
      collection(name: string) {
        expect(name).toBe("orgs");
        return {
          where(field: string, op: string, value: unknown) {
            expect(field).toBe("stripeSubscriptionId");
            expect(op).toBe("==");
            expect(value).toBe("sub_none");
            return {
              limit(_n: number) {
                return {
                  async get() {
                    return { empty: true, docs: [] };
                  }
                };
              }
            };
          }
        };
      }
    } as unknown as Firestore;

    expect(await findOrgBySubscriptionId(db, "sub_none")).toBeNull();
  });

  it("returns doc ref when exactly one org matches", async () => {
    const mockRef = { path: "orgs/org1" };
    const db = {
      collection() {
        return {
          where() {
            return {
              limit() {
                return {
                  async get() {
                    return {
                      empty: false,
                      docs: [{ ref: mockRef }]
                    };
                  }
                };
              }
            };
          }
        };
      }
    } as unknown as Firestore;

    expect(await findOrgBySubscriptionId(db, "sub_live")).toBe(mockRef);
  });
});
