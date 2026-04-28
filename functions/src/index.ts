import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { setGlobalOptions } from "firebase-functions/v2";
import { defineSecret, defineString } from "firebase-functions/params";
import { parseAllowedOrigins, parsePublicLeadBlocklist } from "./publicLeadUtils.js";
import { makeGetOrgEntitlements, makeUpdateOrgProfile, makeUpdatePublicCompanyProfile } from "./orgProfileCallables.js";
import { makeGetPublicCompanyDetail, makeListPublicCompanies } from "./publicCompanyHttp.js";
import { makeGetSignedDownloadUrl, makeGetSignedUploadUrl, makeRegisterDocument } from "./documentCallables.js";
import { createStripeBillingHandlers } from "./stripeBilling.js";
import { healthz } from "./healthHttp.js";
import { makeCleanupOperationalCollections } from "./operationalCleanup.js";
import { makeCreateInvoice, makeCreateLead, makeCreateProject } from "./crmCallables.js";
import { makeCreateDiaryEntry } from "./diaryCallables.js";
import { makeCreateProtocolEntry, makeCreateWorkLog } from "./protocolWorkCallables.js";
import { makeSendInviteEmail } from "./inviteEmailCallables.js";
import { makeSubmitPublicLead } from "./publicLeadHttp.js";
import { makeAcceptInvite, makeInviteMember, makeUpdateMembershipRole } from "./teamCallables.js";
import { makeAdminSetOrgBillingState } from "./adminCallables.js";
import {
  makeAdminGetPublicLeadMetrics,
  makeAdminListPublicLeads,
  makeAdminPromotePublicLeadToOrgLead,
  makeAdminUpdatePublicLeadStatus
} from "./publicLeadAdminCallables.js";

setGlobalOptions({ region: "europe-west1", maxInstances: 20 });

initializeApp();
const db = getFirestore();
const stavionAppBase = defineString("STAVION_APP_BASE", { default: "https://app.stavion.cz" });
const publicLeadAllowedOrigins = defineString("PUBLIC_LEAD_ALLOWED_ORIGINS", {
  default: "https://stavion.cz,http://localhost:5173"
});
const publicLeadNotifyTo = defineString("PUBLIC_LEAD_NOTIFY_TO", { default: "info@stavion.cz" });
const publicLeadBlocklist = defineString("PUBLIC_LEAD_BLOCKLIST", { default: "" });

const stripeApiKey = defineSecret("STRIPE_API_KEY");
const stripeWebhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET");
const smtpHost = defineSecret("SMTP_HOST");
const smtpPort = defineSecret("SMTP_PORT");
const smtpUser = defineSecret("SMTP_USER");
const smtpPass = defineSecret("SMTP_PASS");

const getAllowedOrigins = () => parseAllowedOrigins(publicLeadAllowedOrigins.value());

const getPublicLeadBlocklist = () => parsePublicLeadBlocklist(publicLeadBlocklist.value());

export const listPublicCompanies = makeListPublicCompanies(db);
export const getPublicCompanyDetail = makeGetPublicCompanyDetail(db);
export const getSignedUploadUrl = makeGetSignedUploadUrl(db);
export const registerDocument = makeRegisterDocument(db);
export const getSignedDownloadUrl = makeGetSignedDownloadUrl(db);

export const { createCheckoutSession, getCheckoutSessionStatus, completePaidRegistration, stripeWebhook } =
  createStripeBillingHandlers({ db, stripeApiKey, stripeWebhookSecret });

export { healthz };

export const createLead = makeCreateLead(db);
export const createProject = makeCreateProject(db);
export const createInvoice = makeCreateInvoice(db);
export const createDiaryEntry = makeCreateDiaryEntry(db);
export const createProtocolEntry = makeCreateProtocolEntry(db);
export const createWorkLog = makeCreateWorkLog(db);
export const inviteMember = makeInviteMember(db);
export const updateMembershipRole = makeUpdateMembershipRole(db);

export const adminSetOrgBillingState = makeAdminSetOrgBillingState(db);
export const adminListPublicLeads = makeAdminListPublicLeads(db);
export const adminUpdatePublicLeadStatus = makeAdminUpdatePublicLeadStatus(db);
export const adminGetPublicLeadMetrics = makeAdminGetPublicLeadMetrics(db);
export const adminPromotePublicLeadToOrgLead = makeAdminPromotePublicLeadToOrgLead(db);

export const updateOrgProfile = makeUpdateOrgProfile(db);
export const updatePublicCompanyProfile = makeUpdatePublicCompanyProfile(db);
export const getOrgEntitlements = makeGetOrgEntitlements(db);

export const sendInviteEmail = makeSendInviteEmail({
  db,
  stavionAppBase,
  smtpHost,
  smtpPort,
  smtpUser,
  smtpPass
});

export const acceptInvite = makeAcceptInvite(db);

export const submitPublicLead = makeSubmitPublicLead({
  db,
  getAllowedOrigins,
  getPublicLeadBlocklist,
  publicLeadNotifyTo,
  smtpHost,
  smtpPort,
  smtpUser,
  smtpPass
});

export const cleanupOperationalCollections = makeCleanupOperationalCollections(db);
