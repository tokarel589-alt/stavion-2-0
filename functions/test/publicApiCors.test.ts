import { describe, expect, it } from "vitest";
import { setPublicApiCors } from "../src/publicApiCors.js";

describe("setPublicApiCors", () => {
  it("sets read-only public catalog CORS headers", () => {
    const calls: [string, string][] = [];
    setPublicApiCors({
      set(name: string, value: string) {
        calls.push([name, value]);
      }
    });
    expect(calls).toEqual([
      ["Access-Control-Allow-Origin", "*"],
      ["Access-Control-Allow-Methods", "GET, OPTIONS"],
      ["Access-Control-Allow-Headers", "Content-Type"]
    ]);
  });
});
