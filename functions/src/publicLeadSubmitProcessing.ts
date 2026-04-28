import nodemailer from "nodemailer";
import { FieldValue } from "firebase-admin/firestore";
import { SubmitPublicLeadRequestSchema } from "@stavion/shared";
import { assessPublicLeadRisk } from "./publicLeadUtils.js";
import type { SubmitPublicLeadDeps } from "./publicLeadSubmitTypes.js";
import { makePublicLeadFingerprint, sanitize } from "./utils.js";

export type SubmitPublicLeadOutcome = "accepted" | "honeypot" | "blocked" | "duplicate";

type ProcessingDeps = Pick<
  SubmitPublicLeadDeps,
  "db" | "getPublicLeadBlocklist" | "smtpHost" | "smtpPort" | "smtpUser" | "smtpPass" | "publicLeadNotifyTo"
>;

/**
 * Parsuje tělo, ověří blocklist, risk, dedupe, uloží lead a odešle notifikační mail.
 */
export const runPublicLeadSubmissionAfterRateLimit = async (
  deps: ProcessingDeps,
  body: unknown,
  ip: string
): Promise<SubmitPublicLeadOutcome> => {
  const { db, getPublicLeadBlocklist, smtpHost, smtpPort, smtpUser, smtpPass, publicLeadNotifyTo } = deps;

  const payload = SubmitPublicLeadRequestSchema.parse(body ?? {});

  if (payload.website && payload.website.trim().length > 0) {
    return "honeypot";
  }

  const email = sanitize(payload.email).toLowerCase();
  const message = sanitize(payload.message);
  const blocklist = getPublicLeadBlocklist();
  const emailDomain = email.split("@")[1] ?? "";
  if (blocklist.includes(email) || blocklist.includes(emailDomain) || blocklist.includes(ip)) {
    return "blocked";
  }
  const { riskLevel, flags: riskFlags } = assessPublicLeadRisk({ email, phone: payload.phone, message }, ip);
  const dedupeKey = makePublicLeadFingerprint(email, message);
  const dedupeRef = db.doc(`_idempotency/public_lead_${dedupeKey}`);
  const dedupeCutoff = Date.now() - 1000 * 60 * 30;
  const dedupeTtlMs = Date.now() + 1000 * 60 * 60 * 48;
  const isDuplicate = await db.runTransaction(async (tx) => {
    const snap = await tx.get(dedupeRef);
    if (snap.exists) {
      const lastSeenAt = Number(snap.data()?.lastSeenAtMs ?? 0);
      if (lastSeenAt >= dedupeCutoff) {
        tx.set(
          dedupeRef,
          {
            hitCount: FieldValue.increment(1),
            updatedAt: FieldValue.serverTimestamp(),
            ttlAt: dedupeTtlMs
          },
          { merge: true }
        );
        return true;
      }
    }
    tx.set(
      dedupeRef,
      {
        lastSeenAtMs: Date.now(),
        hitCount: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
        ttlAt: dedupeTtlMs
      },
      { merge: true }
    );
    return false;
  });
  if (isDuplicate) {
    return "duplicate";
  }

  const lead = {
    companyName: sanitize(payload.companyName),
    contactName: sanitize(payload.contactName),
    email,
    phone: payload.phone ? sanitize(payload.phone) : null,
    message,
    source: "stavion.cz",
    status: "new",
    dedupeKey,
    riskLevel,
    riskFlags,
    createdAt: FieldValue.serverTimestamp()
  };
  await db.collection("public_leads").add(lead);

  try {
    const port = Number(smtpPort.value());
    const transporter = nodemailer.createTransport({
      host: smtpHost.value(),
      port,
      secure: port === 465,
      auth: { user: smtpUser.value(), pass: smtpPass.value() }
    });
    const notifyEmail = publicLeadNotifyTo.value().trim() || "info@stavion.cz";
    await transporter.sendMail({
      from: `"STAVION Lead Bot" <${smtpUser.value()}>`,
      to: notifyEmail,
      replyTo: lead.email,
      subject: `${riskLevel === "high" ? "[RISK] " : ""}Nová poptávka: ${lead.companyName}`,
      text: [
        "Přišla nová poptávka z webu stavion.cz.",
        "",
        `Riziko: ${riskLevel}`,
        `Rizikové signály: ${riskFlags.length ? riskFlags.join(", ") : "zadne"}`,
        "",
        `Firma: ${lead.companyName}`,
        `Kontakt: ${lead.contactName}`,
        `E-mail: ${lead.email}`,
        `Telefon: ${lead.phone ?? "-"}`,
        "",
        "Zpráva:",
        lead.message
      ].join("\n")
    });
  } catch (mailError) {
    console.error("submitPublicLead: notify mail failed", mailError);
  }

  return "accepted";
};
