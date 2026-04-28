import { httpsCallable } from "firebase/functions";
import { CallableUserError, formatCallableUserMessage } from "./callableErrors";
import { functions } from "./firebase";

export type ApiError = {
  message: string;
};

export type PublicLeadStatus = "new" | "contacted" | "qualified" | "won" | "lost";
export type PublicLeadRiskLevel = "low" | "medium" | "high";
export type LicensePlan = "basic" | "full";
export type LicenseOffer = "standard" | "founder" | "preorder";

export type AdminPublicLead = {
  id: string;
  companyName: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: PublicLeadStatus;
  riskLevel: PublicLeadRiskLevel;
  riskFlags: string[];
  source: string | null;
  createdAt: unknown;
  updatedAt: unknown;
};

export type OrgEntitlements = {
  plan: LicensePlan;
  offer: LicenseOffer;
  source: "explicit" | "price_map" | "price_id" | "default";
  billingAllowsWorkspace: boolean;
  billingAllowsPublicListing: boolean;
  licenseModules: {
    publicListing: boolean;
    crmCore: boolean;
    team: boolean;
    documents: boolean;
    invoicing: boolean;
    diary: boolean;
    protocols: boolean;
    worklogs: boolean;
    analytics: boolean;
  };
  publicListing: boolean;
  crmCore: boolean;
  team: boolean;
  documents: boolean;
  invoicing: boolean;
  diary: boolean;
  protocols: boolean;
  worklogs: boolean;
  analytics: boolean;
  publicProfile: {
    slug: string;
    visibilityState: "draft" | "published";
    publicReady: boolean;
    listedPublicly: boolean;
    readinessErrors: string[];
  };
};

export type PublicPortfolioProject = {
  title: string;
  location?: string;
  summary?: string;
};

const call = async <TReq, TRes>(name: string, payload: TReq): Promise<TRes> => {
  try {
    const fn = httpsCallable<TReq, TRes>(functions, name);
    const result = await fn(payload);
    return result.data;
  } catch (error: unknown) {
    const err = error as { message?: string; code?: string };
    const raw = err.message ?? "";
    const code = typeof err.code === "string" ? err.code : "";
    throw new CallableUserError(formatCallableUserMessage(raw, code), code || undefined);
  }
};

export const api = {
  createCheckoutSession: (payload: {
    orgId: string;
    companyName: string;
    contactName?: string;
    companyEmail: string;
    ownerUid: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    registrationData?: {
      company?: {
        ico?: string;
        dic?: string;
        phone?: string;
        website?: string;
        about?: string;
      };
    };
  }) => call<typeof payload, { sessionId: string; url: string | null }>("createCheckoutSession", payload),
  getCheckoutSessionStatus: (payload: { sessionId: string }) =>
    call<typeof payload, { sessionId: string; paymentStatus: string; status: string }>("getCheckoutSessionStatus", payload),
  completePaidRegistration: (payload: { sessionId: string }) =>
    call<typeof payload, { ok: boolean; orgId: string }>("completePaidRegistration", payload),
  createLead: (payload: {
    orgId: string;
    title: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    valueEstimateCzk?: number;
    notes?: string;
  }) => call<typeof payload, { id: string }>("createLead", payload),
  createProject: (payload: {
    orgId: string;
    leadId?: string;
    name: string;
    status?: "draft" | "active" | "done" | "cancelled";
    startsAt?: string;
    endsAt?: string;
  }) => call<typeof payload, { id: string }>("createProject", payload),
  createInvoice: (payload: {
    orgId: string;
    projectId: string;
    issueDate: string;
    dueDate: string;
    amountCzk: number;
    vatRate: number;
    note?: string;
  }) => call<typeof payload, { id: string }>("createInvoice", payload),
  createDiaryEntry: (payload: {
    orgId: string;
    projectId: string;
    body: string;
    title?: string;
    occurredOn?: string;
  }) => call<typeof payload, { id: string }>("createDiaryEntry", payload),
  createProtocolEntry: (payload: {
    orgId: string;
    projectId: string;
    title: string;
    body?: string;
    kind?: "handover" | "inspection" | "meeting" | "other";
    occurredOn?: string;
  }) => call<typeof payload, { id: string }>("createProtocolEntry", payload),
  createWorkLog: (payload: {
    orgId: string;
    projectId: string;
    description: string;
    durationMinutes: number;
    workedDate: string;
  }) => call<typeof payload, { id: string }>("createWorkLog", payload),
  inviteMember: (payload: { orgId: string; email: string; role: "admin" | "worker" }) =>
    call<typeof payload, { inviteId: string }>("inviteMember", payload),
  updateMembershipRole: (payload: { orgId: string; targetUid: string; role: "owner" | "admin" | "worker" }) =>
    call<typeof payload, { ok: boolean }>("updateMembershipRole", payload),
  adminSetOrgBillingState: (payload: {
    orgId: string;
    state: "active" | "past_due" | "cancelled" | "suspended";
    reason: string;
  }) => call<typeof payload, { ok: boolean }>("adminSetOrgBillingState", payload),
  updateOrgProfile: (payload: {
    orgId: string;
    name: string;
    contactName?: string;
    ico?: string;
    dic?: string;
    phone?: string;
    website?: string;
    about?: string;
  }) => call<typeof payload, { ok: boolean }>("updateOrgProfile", payload),
  updatePublicCompanyProfile: (payload: {
    orgId: string;
    slug: string;
    headline?: string;
    aboutShort?: string;
    locations: string[];
    trades: string[];
    certifications: string[];
    partnerBadges: string[];
    referenceNote?: string;
    portfolioProjects: PublicPortfolioProject[];
    galleryImageUrls: string[];
    publicEmail?: string;
    publicPhone?: string;
    publicWebsite?: string;
    visibilityState: "draft" | "published";
  }) =>
    call<typeof payload, { ok: boolean; publicReady: boolean; readinessErrors: string[]; listedPublicly: boolean }>(
      "updatePublicCompanyProfile",
      payload
    ),
  getOrgEntitlements: (payload: { orgId: string }) => call<typeof payload, OrgEntitlements>("getOrgEntitlements", payload),
  getSignedUploadUrl: (payload: {
    orgId: string;
    projectId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
  }) => call<typeof payload, { uploadUrl: string; objectPath: string; expiresAt: string }>("getSignedUploadUrl", payload),
  registerDocument: (payload: {
    orgId: string;
    projectId: string;
    storageObjectPath: string;
    title: string;
    sizeBytes: number;
    contentType: string;
  }) => call<typeof payload, { id: string }>("registerDocument", payload),
  getSignedDownloadUrl: (payload: { orgId: string; documentId: string }) =>
    call<typeof payload, { url: string; expiresAt: string }>("getSignedDownloadUrl", payload),
  sendInviteEmail: (payload: { orgId: string; inviteId: string }) => call<typeof payload, { ok: boolean }>("sendInviteEmail", payload),
  acceptInvite: (payload: { orgId: string; inviteId: string }) =>
    call<typeof payload, { ok: boolean; orgId: string; alreadyMember: boolean }>("acceptInvite", payload),
  adminListPublicLeads: (payload: {
    limit?: number;
    status?: PublicLeadStatus;
    riskLevel?: PublicLeadRiskLevel;
    cursorLeadId?: string;
  }) =>
    call<typeof payload, { leads: AdminPublicLead[]; nextCursorLeadId: string | null }>("adminListPublicLeads", payload),
  adminUpdatePublicLeadStatus: (payload: {
    leadId: string;
    status: PublicLeadStatus;
    note?: string;
    requestId?: string;
  }) =>
    call<typeof payload, { ok: boolean; previousStatus: PublicLeadStatus; status: PublicLeadStatus; idempotent: boolean }>(
      "adminUpdatePublicLeadStatus",
      payload
    ),
  adminGetPublicLeadMetrics: (payload?: { days?: number }) =>
    call<typeof payload, { days: number; from: string; total: number; byStatus: Record<PublicLeadStatus, number>; latestLeadAt: unknown }>(
      "adminGetPublicLeadMetrics",
      payload ?? {}
    ),
  adminPromotePublicLeadToOrgLead: (payload: {
    leadId: string;
    orgId: string;
    title?: string;
    notes?: string;
  }) =>
    call<typeof payload, { ok: boolean; orgLeadId: string; alreadyPromoted: boolean }>("adminPromotePublicLeadToOrgLead", payload)
};
