import { z } from "zod";

export const optionalUrl = z
  .string()
  .max(300)
  .optional()
  .refine(
    (v) => v === undefined || v === "" || z.string().url().safeParse(v).success,
    "Invalid URL"
  );
