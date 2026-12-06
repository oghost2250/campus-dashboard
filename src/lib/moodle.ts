/**
 * The Moodle base URL is user supplied, and the server then fetches it while
 * carrying the student's Moodle token. Only the university's own host may ever
 * be used, otherwise a student could point our server at arbitrary or internal
 * addresses (SSRF) and exfiltrate the token.
 */

export const ALLOWED_MOODLE_HOSTS = ["moodle.zewailcity.edu.eg"] as const;

export const DEFAULT_MOODLE_BASE = `https://${ALLOWED_MOODLE_HOSTS[0]}`;

/**
 * Returns the https origin for an allowed Moodle host, or null. Paths, ports,
 * credentials and every non-https scheme are discarded.
 */
export function resolveMoodleBase(
  input: string | null | undefined,
): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!ALLOWED_MOODLE_HOSTS.includes(url.hostname.toLowerCase() as never)) {
    return null;
  }

  return url.origin;
}

/** Stored (or environment) value when it is allowed, otherwise the default. */
export function moodleBaseOrDefault(input: string | null | undefined): string {
  return resolveMoodleBase(input) ?? DEFAULT_MOODLE_BASE;
}
