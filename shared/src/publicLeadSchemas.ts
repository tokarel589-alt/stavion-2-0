import { z } from "zod";

export const SubmitPublicLeadRequestSchema = z.object({
  companyName: z.string().min(2).max(140),
  contactName: z.string().min(2).max(140),
  email: z.email(),
  phone: z.string().min(7).max(40).optional(),
  message: z.string().min(10).max(4000),
  consent: z.literal(true),
  website: z.string().max(0).optional()
});

export const PublicLeadStatusSchema = z.enum(["new", "contacted", "qualified", "won", "lost"]);
export const PublicLeadRiskLevelSchema = z.enum(["low", "medium", "high"]);

export const AdminListPublicLeadsRequestSchema = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  status: PublicLeadStatusSchema.optional(),
  riskLevel: PublicLeadRiskLevelSchema.optional(),
  cursorLeadId: z.string().min(6).max(128).optional()
});

export const AdminUpdatePublicLeadStatusRequestSchema = z.object({
  leadId: z.string().min(6).max(128),
  status: PublicLeadStatusSchema,
  note: z.string().max(1000).optional(),
  requestId: z.string().min(8).max(128).optional()
});

export const AdminGetPublicLeadMetricsRequestSchema = z.object({
  days: z.number().int().min(1).max(365).default(30)
});

export const AdminPromotePublicLeadToOrgLeadRequestSchema = z.object({
  leadId: z.string().min(6).max(128),
  orgId: z.string().min(3).max(64),
  title: z.string().min(2).max(200).optional(),
  notes: z.string().max(4000).optional()
});
