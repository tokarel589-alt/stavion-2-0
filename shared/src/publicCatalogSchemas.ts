import { z } from "zod";

export const ListPublicCompaniesRequestSchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(6),
  trade: z.string().min(2).max(80).optional(),
  location: z.string().min(2).max(80).optional()
});

export const GetPublicCompanyDetailRequestSchema = z.object({
  slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/)
});
