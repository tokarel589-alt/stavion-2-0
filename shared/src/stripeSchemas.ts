import { z } from "zod";

export const CreateCheckoutSessionRequestSchema = z.object({
  orgId: z.string().min(3).max(30).regex(/^[a-z0-9_]+$/),
  companyName: z.string().min(2).max(140),
  contactName: z.string().min(2).max(140).optional(),
  companyEmail: z.email(),
  ownerUid: z.string().min(6),
  priceId: z.string().min(6),
  successUrl: z.url(),
  cancelUrl: z.url(),
  registrationData: z
    .object({
      company: z
        .object({
          ico: z.string().max(30).optional(),
          dic: z.string().max(40).optional(),
          phone: z.string().max(50).optional(),
          website: z.url().optional(),
          about: z.string().max(3000).optional()
        })
        .optional()
    })
    .optional()
});

export const GetCheckoutSessionStatusRequestSchema = z.object({
  sessionId: z.string().min(6)
});

export const CompletePaidRegistrationRequestSchema = z.object({
  sessionId: z.string().min(6)
});
