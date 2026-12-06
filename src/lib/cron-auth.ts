import { timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env";

/**
 * Cron endpoints are public URLs. They are authorised only by a shared bearer
 * secret, compared in constant time so the comparison cannot be timed.
 *
 * In development a missing CRON_SECRET is tolerated so `npm run dev` can hit
 * the route; in production `env.ts` refuses to boot without it.
 */
export function isCronAuthorized(request: Request): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";

  const provided = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;

  const providedBytes = Buffer.from(provided, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  if (providedBytes.length !== expectedBytes.length) return false;
  return timingSafeEqual(providedBytes, expectedBytes);
}
