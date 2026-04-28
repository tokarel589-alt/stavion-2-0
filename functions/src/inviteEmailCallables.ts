import nodemailer from "nodemailer";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { SendInviteEmailRequestSchema } from "@stavion/shared";
import { assertAuth, assertRateLimit, requireOrgRole, writeAuditLog } from "./coreAccess.js";
import { requireOrgEffectiveEntitlement } from "./entitlementAccess.js";
import type { SendInviteEmailDeps } from "./inviteEmailTypes.js";
import { sanitize } from "./utils.js";

export type { SendInviteEmailDeps } from "./inviteEmailTypes.js";

export const makeSendInviteEmail = ({ db, stavionAppBase, smtpHost, smtpPort, smtpUser, smtpPass }: SendInviteEmailDeps) =>
  onCall({ secrets: [smtpHost, smtpPort, smtpUser, smtpPass] }, async (req) => {
    const payload = SendInviteEmailRequestSchema.parse(req.data);
    assertAuth(req.auth?.uid);
    await assertRateLimit(db, "sendInviteEmail", req.auth!.uid);
    await requireOrgRole(db, payload.orgId, req.auth!.uid, ["owner", "admin"]);
    await requireOrgEffectiveEntitlement(db, payload.orgId, "team");

    const inviteRef = db.doc(`orgs/${payload.orgId}/invites/${payload.inviteId}`);
    const inviteSnap = await inviteRef.get();
    if (!inviteSnap.exists) {
      throw new HttpsError("not-found", "Invite not found.");
    }
    const invite = inviteSnap.data() as { email: string; status: string; role: string };
    if (invite.status !== "pending") {
      throw new HttpsError("failed-precondition", "Invite is not pending.");
    }

    const orgSnap = await db.doc(`orgs/${payload.orgId}`).get();
    const orgName = orgSnap.data()?.name ? String(orgSnap.data()!.name) : "STAVION";

    const port = Number(smtpPort.value());
    const transporter = nodemailer.createTransport({
      host: smtpHost.value(),
      port,
      secure: port === 465,
      auth: { user: smtpUser.value(), pass: smtpPass.value() }
    });

    const appBase = stavionAppBase.value().replace(/\/$/, "");
    const regUrl = `${appBase}/pozvanka?org=${encodeURIComponent(payload.orgId)}&invite=${encodeURIComponent(
      payload.inviteId
    )}&email=${encodeURIComponent(invite.email)}`;

    await transporter.sendMail({
      from: `"STAVION" <${smtpUser.value()}>`,
      to: invite.email,
      subject: `Pozvánka do STAVION – ${orgName}`,
      html: `<h2>Pozvánka do STAVION</h2><p>Organizace: <b>${sanitize(orgName)}</b></p><p>Role: ${sanitize(invite.role)}</p><p><a href="${regUrl}">Přijmout pozvánku</a></p><p><small>${regUrl}</small></p>`
    });
    await writeAuditLog(db, payload.orgId, req.auth!.uid, "invite_email_sent", { inviteId: payload.inviteId });
    return { ok: true };
  });
