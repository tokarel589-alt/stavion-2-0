import { z } from "zod";

export const OrgRoleSchema = z.enum(["owner", "admin", "worker"]);
export type OrgRole = z.infer<typeof OrgRoleSchema>;

/** Sjednoceno s legacy: krátké org ID (3–30), nové můžou být delší. */
export const BaseOrgRequestSchema = z.object({
  orgId: z.string().min(3).max(64)
});
