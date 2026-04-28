import { z } from "zod";
import { BaseOrgRequestSchema } from "./orgCommon.js";
import { optionalUrl } from "./schemaUtils.js";

export const UpdateOrgProfileRequestSchema = BaseOrgRequestSchema.extend({
  name: z.string().min(2).max(200),
  contactName: z.string().max(160).optional(),
  ico: z.string().max(30).optional(),
  dic: z.string().max(40).optional(),
  phone: z.string().max(50).optional(),
  website: optionalUrl,
  about: z.string().max(3000).optional()
});

export const PublicProfileVisibilityStateSchema = z.enum(["draft", "published"]);
export const LicensePlanSchema = z.enum(["basic", "full"]);
export const LicenseOfferSchema = z.enum(["standard", "founder", "preorder"]);

const PublicProfileListItemSchema = z.string().min(2).max(80);
const PublicPortfolioItemSchema = z.object({
  title: z.string().min(2).max(120),
  location: z.string().max(80).optional(),
  summary: z.string().max(240).optional()
});

export const UpdatePublicCompanyProfileRequestSchema = BaseOrgRequestSchema.extend({
  slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  headline: z.string().max(160).optional(),
  aboutShort: z.string().max(600).optional(),
  locations: z.array(PublicProfileListItemSchema).max(20).default([]),
  trades: z.array(PublicProfileListItemSchema).max(20).default([]),
  certifications: z.array(PublicProfileListItemSchema).max(12).default([]),
  partnerBadges: z.array(PublicProfileListItemSchema).max(12).default([]),
  referenceNote: z.string().max(240).optional(),
  portfolioProjects: z.array(PublicPortfolioItemSchema).max(6).default([]),
  galleryImageUrls: z.array(z.url()).max(6).default([]),
  publicEmail: z.email().optional(),
  publicPhone: z.string().max(50).optional(),
  publicWebsite: optionalUrl,
  visibilityState: PublicProfileVisibilityStateSchema.default("draft")
});

export const GetOrgEntitlementsRequestSchema = BaseOrgRequestSchema;

export type LicensePlan = z.infer<typeof LicensePlanSchema>;
export type LicenseOffer = z.infer<typeof LicenseOfferSchema>;
