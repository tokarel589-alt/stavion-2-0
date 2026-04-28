import { describe, expect, it } from "vitest";
import { CallableUserError, formatCallableUserMessage, getCallableErrorParts } from "./callableErrors";

describe("formatCallableUserMessage", () => {
  it("maps unauthenticated code", () => {
    expect(formatCallableUserMessage("", "functions/unauthenticated")).toBe("Je potřeba se přihlásit.");
  });

  it("maps English sign-in message", () => {
    expect(formatCallableUserMessage("Sign in is required.")).toBe("Je potřeba se přihlásit.");
  });

  it("maps payment pending message", () => {
    expect(formatCallableUserMessage("Payment is not completed yet.")).toContain("Platba");
  });

  it("refines Czech invite email mismatch", () => {
    expect(formatCallableUserMessage("Tato pozvánka je pro jiný e-mail.")).toContain("jinému e-mailu");
  });

  it("preserves arbitrary Czech backend text", () => {
    expect(formatCallableUserMessage("Organizace neexistuje.")).toBe("Organizace neexistuje.");
  });

  it("maps license gate (English legacy message)", () => {
    expect(
      formatCallableUserMessage("This feature is not enabled for the current license or subscription state.")
    ).toBe("Tato funkce není v aktuální licenci nebo ve stavu předplatného k dispozici.");
  });
});

describe("getCallableErrorParts", () => {
  it("unwraps CallableUserError", () => {
    const e = new CallableUserError("Platba čeká.", "functions/failed-precondition");
    expect(getCallableErrorParts(e)).toEqual({
      message: "Platba čeká.",
      firebaseCode: "functions/failed-precondition"
    });
  });

  it("falls back for plain Error", () => {
    expect(getCallableErrorParts(new Error("x"))).toEqual({ message: "x" });
  });
});
