/**
 * Domains whose verified Google accounts may skip manual approval.
 *
 * The university's real addresses end in `zewailcity.edu.eg`; the older
 * `zewail.edu.eg` suffix does not exist and silently approved nobody.
 */
const AUTOMATIC_APPROVAL_DOMAINS = ["zewailcity.edu.eg"] as const;

export function isAutomaticallyApprovedEmail(
  email: string | null | undefined,
  provider: string | null | undefined,
  emailVerified: boolean | null | undefined,
) {
  const normalized = email?.trim().toLowerCase() ?? "";
  return (
    provider === "google" &&
    emailVerified === true &&
    AUTOMATIC_APPROVAL_DOMAINS.some((domain) => normalized.endsWith(`@${domain}`))
  );
}
