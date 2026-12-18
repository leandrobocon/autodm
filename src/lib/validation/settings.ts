import { z } from "zod";
import { isValidTimeZone } from "@/lib/timezone";

export const metaAppSchema = z
  .object({
    appId: z
      .string()
      .trim()
      .regex(/^\d{5,25}$/, "The App ID is a number (5–25 digits)"),
    /** Write-only: blank keeps the stored secret. */
    appSecret: z
      .string()
      .trim()
      .refine((v) => v === "" || (v.length >= 16 && v.length <= 128), "The App Secret is 16–128 characters")
      .optional()
      .default(""),
    /** New Meta apps only get Unified Login; existing Instagram Login apps keep the legacy flow. */
    authMode: z.enum(["instagram_login", "unified_login"]).optional().default("instagram_login"),
    /** Facebook Login for Business configuration id (required for Unified Login). */
    configId: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{5,25}$/.test(v), "The Config ID is a number (5–25 digits)")
      .optional()
      .default(""),
    /** Preferred account when a Unified Login grant shares several Instagram accounts. */
    igUsername: z
      .string()
      .trim()
      .transform((v) => v.replace(/^@/, ""))
      .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), "Enter an Instagram username")
      .optional()
      .default(""),
  })
  .superRefine((v, ctx) => {
    if (v.authMode === "unified_login" && !v.configId) {
      ctx.addIssue({
        code: "custom",
        path: ["configId"],
        message: "Unified Login needs the Config ID from your Meta app configuration",
      });
    }
  });

export const processingSchema = z.object({
  mode: z.enum(["webhook", "n8n"]),
  enabled: z.boolean(),
});

/** Days to keep comment records; 0 = keep forever. */
export const RETENTION_DAY_OPTIONS = [30, 90, 180, 365, 0] as const;
export const DEFAULT_RETENTION_DAYS = 365;
export const retentionDaysSchema = z.union([
  z.literal(30),
  z.literal(90),
  z.literal(180),
  z.literal(365),
  z.literal(0),
]);
export const retentionSchema = z.object({ retentionDays: retentionDaysSchema });

export const timeZoneSchema = z.object({
  timeZone: z.string().trim().refine(isValidTimeZone, "Unknown time zone"),
});

export const apiKeyNameSchema = z.object({
  name: z.string().trim().min(1, "Give the key a name").max(60, "At most 60 characters"),
});

/** Shown on the public privacy policy and data deletion pages. Also used by the SETTINGS registry. */
export const operatorNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your name or business name")
  .max(100, "At most 100 characters");

export const contactEmailSchema = z
  .string()
  .trim()
  .max(254, "At most 254 characters")
  .pipe(z.email("Enter a valid email address"));

export const publicContactSchema = z.object({
  operatorName: operatorNameSchema,
  contactEmail: contactEmailSchema,
});
export type PublicContactInput = z.input<typeof publicContactSchema>;
