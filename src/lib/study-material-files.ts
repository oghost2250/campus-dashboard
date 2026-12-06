/**
 * Single source of truth for which study-material uploads we accept and how
 * their bytes are sniffed.
 *
 * The browser-declared MIME type is attacker controlled, so every write and
 * every read re-checks the real bytes against this allowlist. Anything else is
 * rejected on upload and served as an opaque download on read.
 */

export const ALLOWED_STUDY_MATERIAL_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
] as const;

export type StudyMaterialMime = (typeof ALLOWED_STUDY_MATERIAL_TYPES)[number];

export function isAllowedStudyMaterialType(
  value: string | null | undefined,
): value is StudyMaterialMime {
  return (
    typeof value === "string" &&
    (ALLOWED_STUDY_MATERIAL_TYPES as readonly string[]).includes(value)
  );
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[offset + i] !== signature[i]) return false;
  }
  return true;
}

function isProbablyText(bytes: Uint8Array) {
  // Text must not be empty, must not contain NUL bytes, and must be valid
  // UTF-8. That is enough to stop HTML/SVG payloads disguised as text/plain
  // only when they would be rendered as HTML - which we never do - while
  // still allowing normal notes and subtitles.
  if (bytes.length === 0) return false;
  for (let i = 0; i < bytes.length; i += 1) {
    if (bytes[i] === 0) return false;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns the MIME type implied by the file's magic bytes, or null when the
 * bytes do not match any allowed type.
 */
export function sniffStudyMaterialType(bytes: Uint8Array): StudyMaterialMime | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  if (isProbablyText(bytes)) return "text/plain";
  return null;
}

export type ParsedStudyMaterialFile = {
  mime: string;
  bytes: Uint8Array;
};

/**
 * Decodes a stored data URL (or a legacy bare base64 payload) without trusting
 * the MIME type written in its header.
 */
export function decodeStudyMaterialFile(
  stored: string,
  fallbackType: string,
): ParsedStudyMaterialFile | null {
  if (typeof stored !== "string" || stored.length === 0) return null;

  let mime = fallbackType || "";
  let base64 = stored;

  if (stored.startsWith("data:")) {
    const comma = stored.indexOf(",");
    if (comma === -1) return null;
    const header = stored.slice(5, comma);
    base64 = stored.slice(comma + 1);
    const [type, ...params] = header.split(";");
    mime = type || "";
    if (!params.some((p) => p.toLowerCase() === "base64")) return null;
  }

  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64)) return null;

  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0) return null;
  return { mime, bytes };
}

/**
 * The MIME type the data URL header claims, lowercased, or null when the value
 * is not a data URL.
 */
export function dataUrlMime(stored: string): string | null {
  if (!stored.startsWith("data:")) return null;
  const comma = stored.indexOf(",");
  if (comma === -1) return null;
  const header = stored.slice(5, comma);
  const [type] = header.split(";");
  return type ? type.toLowerCase() : null;
}

export function isDataUrlBase64(stored: string) {
  if (!stored.startsWith("data:")) return false;
  const comma = stored.indexOf(",");
  if (comma === -1) return false;
  return stored
    .slice(5, comma)
    .split(";")
    .some((p) => p.toLowerCase() === "base64");
}
