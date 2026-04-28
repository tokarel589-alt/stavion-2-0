import { z } from "zod";

export const AdminSetOrgBillingStateRequestSchema = z.object({
  orgId: z.string().min(3).max(64),
  state: z.enum(["active", "past_due", "cancelled", "suspended"]),
  reason: z.string().min(3).max(500)
});
