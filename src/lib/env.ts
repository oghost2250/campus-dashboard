import "server-only";
import { z } from "zod";

/**
 * Fail fast on boot if a required secret is missing, instead of throwing a
 * cryptic error on the first request that needs it.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  AUTH_URL: z
    .string()
    .min(1)
    .default(() =>
      process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000",
    ),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .min(1)
    .default(() =>
      process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000",
    ),
  /** Optional campus domain, e.g. "zewailcity.edu.eg". Blank accepts any email. */
  ALLOWED_EMAIL_DOMAIN: z
    .string()
    .optional()
    .transform((value) => value?.trim().replace(/^@/, "").toLowerCase() || null),
  /** Web Push (VAPID). Both keys are required to send lecture alarms. */
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().min(1).default("mailto:no-reply@example.com"),
  /** Shared secret the reminder scheduler sends as "Authorization: Bearer <secret>". */
  CRON_SECRET: z.string().optional(),
  /** IANA zone used to read schedule days/times (stored as local wall time). */
  APP_TIME_ZONE: z.string().min(1).default("Africa/Cairo"),
}).superRefine((value, ctx) => {
  // Without a cron secret the reminder endpoints would be open to anyone who
  // knows the URL, so production must not boot without one.
  if (process.env.NODE_ENV === "production" && !value.CRON_SECRET?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["CRON_SECRET"],
      message: "CRON_SECRET is required in production",
    });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment variables:\n${issues}`);
}

export const env = parsed.data;

export const isGoogleEnabled = Boolean(
  env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET,
);

/** True when both VAPID keys are present, i.e. alarms can actually be sent. */
export const isPushConfigured = Boolean(
  env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY,
);
