import { prisma } from "@/lib/prisma";
import { notFound, requireUserId, unauthorized } from "@/lib/api";
import {
  decodeStudyMaterialFile,
  isAllowedStudyMaterialType,
  sniffStudyMaterialType,
} from "@/lib/study-material-files";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

const CHUNK_SIZE = 256 * 1024;

/**
 * Anything that is not opened in a browser tab is downloaded instead. That
 * keeps an unexpected upload from ever executing on our origin.
 *
 * Chromium refuses to render its PDF viewer inside a sandboxed document, so PDF
 * responses use the same policy without `sandbox`; the file is still served with
 * nosniff and no script can run inside a PDF document.
 */
const FILE_CSP_BASE =
  "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'";
const FILE_CSP = `${FILE_CSP_BASE}; sandbox`;

function contentDisposition(title: string, mode: "inline" | "attachment") {
  const safe = title.replace(/[^\w.\- ]+/g, "_").trim() || "material";
  const ascii = safe.replace(/[^\x20-\x7e]+/g, "_");
  return `${mode}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

function streamOf(bytes: Uint8Array) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
        controller.enqueue(bytes.subarray(offset, offset + CHUNK_SIZE));
      }
      controller.close();
    },
  });
}

export async function GET(request: Request, { params }: RouteContext) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const { id } = await params;
  const row = await prisma.studyMaterial.findUnique({
    where: { id },
    select: {
      userId: true,
      privacy: true,
      title: true,
      fileType: true,
      fileData: true,
    },
  });

  // Private materials of other accounts are indistinguishable from missing
  // ones, so their existence never leaks.
  if (!row || (row.privacy !== "public" && row.userId !== userId)) {
    return notFound();
  }

  const decoded = decodeStudyMaterialFile(row.fileData, row.fileType);
  if (!decoded) return notFound();

  const { bytes } = decoded;
  // The stored MIME type is not trusted: it must be on the allowlist and the
  // real bytes must agree with it. Older rows may hold anything.
  const declared = decoded.mime.toLowerCase();
  const sniffed = sniffStudyMaterialType(bytes);
  const trusted =
    isAllowedStudyMaterialType(declared) && sniffed === declared;
  const mime = trusted ? declared : "application/octet-stream";
  const mode: "inline" | "attachment" =
    trusted && declared !== "text/plain" ? "inline" : "attachment";

  const total = bytes.length;
  const etag = `"${id}-${total}"`;

  const headers = new Headers({
    "Content-Type": mime,
    "Content-Disposition": contentDisposition(row.title, mode),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "Content-Security-Policy":
      trusted && mime === "application/pdf" ? FILE_CSP_BASE : FILE_CSP,
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
  });

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  const range = request.headers.get("range");
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;

      if (start > end || start >= total) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${total}` },
        });
      }

      const slice = bytes.subarray(start, end + 1);
      headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
      headers.set("Content-Length", String(slice.length));
      return new Response(streamOf(slice), { status: 206, headers });
    }
  }

  headers.set("Content-Length", String(total));
  return new Response(streamOf(bytes), { status: 200, headers });
}
