import { HttpsError, onRequest } from "firebase-functions/v2/https";
import { assertRateLimit } from "./coreAccess.js";
import { gatePublicLeadRequest } from "./publicLeadHttpGates.js";
import { runPublicLeadSubmissionAfterRateLimit } from "./publicLeadSubmitProcessing.js";
import type { SubmitPublicLeadDeps } from "./publicLeadSubmitTypes.js";
import { extractClientIp } from "./utils.js";

/**
 * HTTP handler pro odeslání poptávky z veřejného webu (CORS, rate limit, dedupe, e-mail).
 */
export const makeSubmitPublicLead = (deps: SubmitPublicLeadDeps) =>
  onRequest({ secrets: [deps.smtpHost, deps.smtpPort, deps.smtpUser, deps.smtpPass] }, async (request, response) => {
    const { db, getAllowedOrigins } = deps;

    const allowedOrigins = getAllowedOrigins();
    if (gatePublicLeadRequest(request, response, allowedOrigins)) {
      return;
    }

    const ip = extractClientIp(request.headers["x-forwarded-for"], request.ip);
    try {
      await assertRateLimit(db, "publicLead", ip);
      const outcome = await runPublicLeadSubmissionAfterRateLimit(deps, request.body ?? {}, ip);
      if (outcome === "honeypot") {
        response.status(200).json({ ok: true });
        return;
      }
      if (outcome === "blocked") {
        response.status(403).json({ error: "blocked_sender" });
        return;
      }
      if (outcome === "duplicate") {
        response.status(200).json({ ok: true, duplicate: true });
        return;
      }
      response.status(200).json({ ok: true });
    } catch (e) {
      if (e instanceof HttpsError) {
        response.status(400).json({ error: e.code, message: e.message });
        return;
      }
      response.status(400).json({ error: "invalid_request" });
    }
  });

export type { SubmitPublicLeadDeps } from "./publicLeadSubmitTypes.js";
