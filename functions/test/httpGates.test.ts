import { describe, expect, it } from "vitest";
import { gatePublicCatalogGet } from "../src/publicCatalogHttpGate.js";
import { gatePublicLeadRequest } from "../src/publicLeadHttpGates.js";

type GateAction =
  | { kind: "json"; status: number; body: unknown }
  | { kind: "send"; status: number; body?: string };

function createGateResponseRecorder() {
  const actions: GateAction[] = [];
  const response = {
    set(_name: string, _value: string) {},
    status(code: number) {
      return {
        json(body: unknown) {
          actions.push({ kind: "json", status: code, body });
        },
        send(body?: string) {
          actions.push({ kind: "send", status: code, body });
        }
      };
    }
  };
  return { response, actions };
}

describe("gatePublicCatalogGet", () => {
  it("responds to OPTIONS and stops", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicCatalogGet(response, "OPTIONS");
    expect(stop).toBe(true);
    expect(actions).toEqual([{ kind: "send", status: 204, body: "" }]);
  });

  it("rejects non-GET with 405", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicCatalogGet(response, "POST");
    expect(stop).toBe(true);
    expect(actions).toEqual([{ kind: "json", status: 405, body: { error: "method_not_allowed" } }]);
  });

  it("allows GET without sending body", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicCatalogGet(response, "GET");
    expect(stop).toBe(false);
    expect(actions).toEqual([]);
  });
});

describe("gatePublicLeadRequest", () => {
  const allowed = ["https://stavion.cz"];

  it("OPTIONS with allowed origin returns 204", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicLeadRequest(
      { method: "OPTIONS", headers: { origin: "https://stavion.cz" } },
      response,
      allowed
    );
    expect(stop).toBe(true);
    expect(actions.some((a) => a.kind === "send" && a.status === 204)).toBe(true);
  });

  it("OPTIONS with disallowed origin returns 403", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicLeadRequest(
      { method: "OPTIONS", headers: { origin: "https://evil.example" } },
      response,
      allowed
    );
    expect(stop).toBe(true);
    expect(actions).toContainEqual({
      kind: "json",
      status: 403,
      body: { error: "origin_not_allowed" }
    });
  });

  it("POST with wrong Content-Type returns 415", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicLeadRequest(
      {
        method: "POST",
        headers: {
          origin: "https://stavion.cz",
          "content-type": "text/plain"
        },
        rawBody: Buffer.from("{}")
      },
      response,
      allowed
    );
    expect(stop).toBe(true);
    expect(actions.some((a) => a.kind === "json" && (a.body as { error?: string }).error === "unsupported_media_type")).toBe(
      true
    );
  });

  it("POST with oversized body returns 413", () => {
    const { response, actions } = createGateResponseRecorder();
    const big = Buffer.alloc(21 * 1024);
    const stop = gatePublicLeadRequest(
      {
        method: "POST",
        headers: { origin: "https://stavion.cz", "content-type": "application/json" },
        rawBody: big
      },
      response,
      allowed
    );
    expect(stop).toBe(true);
    expect(actions.some((a) => a.kind === "json" && (a.body as { error?: string }).error === "payload_too_large")).toBe(
      true
    );
  });

  it("POST with valid prelude passes gate", () => {
    const { response, actions } = createGateResponseRecorder();
    const stop = gatePublicLeadRequest(
      {
        method: "POST",
        headers: { origin: "https://stavion.cz", "content-type": "application/json; charset=utf-8" },
        rawBody: Buffer.from(JSON.stringify({}))
      },
      response,
      allowed
    );
    expect(stop).toBe(false);
    expect(actions.filter((a) => a.kind === "json" || a.kind === "send")).toHaveLength(0);
  });
});
