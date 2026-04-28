import { z } from "zod";
import { BaseOrgRequestSchema } from "./orgCommon.js";

export const GetSignedUploadUrlRequestSchema = BaseOrgRequestSchema.extend({
  projectId: z.string().min(3).max(64),
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive().max(25 * 1024 * 1024)
});

export const RegisterDocumentRequestSchema = BaseOrgRequestSchema.extend({
  projectId: z.string().min(3).max(64),
  storageObjectPath: z.string().min(8).max(500),
  title: z.string().min(1).max(200),
  sizeBytes: z.number().int().nonnegative().max(25 * 1024 * 1024),
  contentType: z.string().min(1).max(120)
});

export const GetSignedDownloadUrlRequestSchema = BaseOrgRequestSchema.extend({
  documentId: z.string().min(3).max(128)
});
