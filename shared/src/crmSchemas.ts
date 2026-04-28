import { z } from "zod";
import { BaseOrgRequestSchema } from "./orgCommon.js";

export const CreateLeadRequestSchema = BaseOrgRequestSchema.extend({
  title: z.string().min(2).max(200),
  customerName: z.string().min(2).max(120),
  customerEmail: z.email().optional(),
  customerPhone: z.string().max(40).optional(),
  valueEstimateCzk: z.number().int().nonnegative().optional(),
  notes: z.string().max(4000).optional()
});

export const CreateProjectRequestSchema = BaseOrgRequestSchema.extend({
  leadId: z.string().min(3).max(64).optional(),
  name: z.string().min(2).max(200),
  status: z.enum(["draft", "active", "done", "cancelled"]).default("draft"),
  startsAt: z.string().optional(),
  endsAt: z.string().optional()
});

export const CreateInvoiceRequestSchema = BaseOrgRequestSchema.extend({
  projectId: z.string().min(3).max(64),
  issueDate: z.string().min(10).max(40),
  dueDate: z.string().min(10).max(40),
  amountCzk: z.number().int().positive(),
  vatRate: z.number().min(0).max(100),
  note: z.string().max(4000).optional()
});

export const CreateDiaryEntryRequestSchema = BaseOrgRequestSchema.extend({
  projectId: z.string().min(3).max(64),
  title: z.string().max(200).optional(),
  body: z.string().min(1).max(8000),
  /** Den události (YYYY-MM-DD), volitelné; jinak se bere den uložení na serveru. */
  occurredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
});

/** Záznam protokolu (předání, kontrola, jednání) u zakázky. */
export const CreateProtocolEntryRequestSchema = BaseOrgRequestSchema.extend({
  projectId: z.string().min(3).max(64),
  title: z.string().min(1).max(200),
  body: z.string().max(8000).optional(),
  kind: z.enum(["handover", "inspection", "meeting", "other"]).default("other"),
  occurredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
});

/** Evidence odvedené práce (čas) u zakázky. */
export const CreateWorkLogRequestSchema = BaseOrgRequestSchema.extend({
  projectId: z.string().min(3).max(64),
  description: z.string().min(1).max(4000),
  durationMinutes: z.number().int().positive().max(24 * 60),
  workedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

export type CreateLeadRequest = z.infer<typeof CreateLeadRequestSchema>;
export type CreateProjectRequest = z.infer<typeof CreateProjectRequestSchema>;
export type CreateInvoiceRequest = z.infer<typeof CreateInvoiceRequestSchema>;
export type CreateDiaryEntryRequest = z.infer<typeof CreateDiaryEntryRequestSchema>;
export type CreateProtocolEntryRequest = z.infer<typeof CreateProtocolEntryRequestSchema>;
export type CreateWorkLogRequest = z.infer<typeof CreateWorkLogRequestSchema>;
