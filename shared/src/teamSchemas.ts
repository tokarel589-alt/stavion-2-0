import { z } from "zod";
import { BaseOrgRequestSchema, OrgRoleSchema } from "./orgCommon.js";

export const InviteMemberRequestSchema = BaseOrgRequestSchema.extend({
  email: z.email(),
  role: OrgRoleSchema.exclude(["owner"])
});

export const UpdateMembershipRoleRequestSchema = BaseOrgRequestSchema.extend({
  targetUid: z.string().min(6),
  role: OrgRoleSchema
});

export const SendInviteEmailRequestSchema = BaseOrgRequestSchema.extend({
  inviteId: z.string().min(4).max(64)
});

export const AcceptInviteRequestSchema = BaseOrgRequestSchema.extend({
  inviteId: z.string().min(4).max(64)
});
