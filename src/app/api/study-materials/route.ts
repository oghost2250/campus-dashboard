import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  badRequest,
  conflict,
  invalid,
  readJson,
  requireUserId,
  unauthorized,
} from "@/lib/api";
import {
  dataUrlMime,
  decodeStudyMaterialFile,
  isDataUrlBase64,
  sniffStudyMaterialType,
} from "@/lib/study-material-files";
import { studyMaterialCreateSchema } from "@/lib/validations/study-materials";
import type { StudyMaterialDTO } from "@/lib/types";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_UPLOADS_PER_DAY = 30;
const MAX_MATERIALS_TOTAL = 100;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Materials are listed without their bytes. The base64 payload can be several
 * megabytes per row, so returning it here would make the Study Hub download
 * tens of megabytes on every visit. The client streams each file from
 * `/api/study-materials/[id]/file` only when the student opens it.
 */
function toDTO(row: {
  id: string;
  title: string;
  course: string;
  category: string;
  privacy: string;
  fileType: string;
  ownerName: string;
  createdAt: Date;
  userId: string;
}, currentUserId: string): StudyMaterialDTO {
  return {
    id: row.id,
    title: row.title,
    course: row.course,
    category: row.category,
    privacy: row.privacy === "public" ? "public" : "private",
    fileUrl: `/api/study-materials/${row.id}/file`,
    fileType: row.fileType,
    owner: row.ownerName,
    createdAt: row.createdAt.toISOString(),
    isOwner: row.userId === currentUserId,
  };
}

const LIST_SELECT = {
  id: true,
  title: true,
  course: true,
  category: true,
  privacy: true,
  fileType: true,
  ownerName: true,
  createdAt: true,
  userId: true,
} satisfies Prisma.StudyMaterialSelect;

export async function GET(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") === "community" ? "community" : "vault";
  const course = url.searchParams.get("course")?.trim() || undefined;

  const where: Prisma.StudyMaterialWhereInput =
    scope === "community"
      ? { privacy: "public", ...(course ? { course } : {}) }
      : { userId, ...(course ? { course } : {}) };

  const rows = await prisma.studyMaterial.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: LIST_SELECT,
  });

  return NextResponse.json({ materials: rows.map((r) => toDTO(r, userId)) });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = studyMaterialCreateSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(parsed.error);

  const input = parsed.data;
  // Rough size guard on the base64 payload.
  if (input.fileData.length > MAX_FILE_BYTES * 1.4) {
    return badRequest("FILE_TOO_LARGE");
  }

  // The declared MIME type is attacker controlled: verify the data URL header,
  // that the payload really is base64, and that the bytes match the type.
  const headerMime = dataUrlMime(input.fileData);
  if (!headerMime || !isDataUrlBase64(input.fileData)) {
    return badRequest("INVALID_FILE_DATA");
  }
  if (headerMime !== input.fileType) {
    return badRequest("FILE_TYPE_MISMATCH");
  }

  const decoded = decodeStudyMaterialFile(input.fileData, input.fileType);
  if (!decoded) return badRequest("INVALID_FILE_DATA");

  const sniffed = sniffStudyMaterialType(decoded.bytes);
  if (!sniffed || sniffed !== input.fileType) {
    return badRequest("FILE_TYPE_MISMATCH");
  }

  // Per-user caps live in the database: the in-memory limiter cannot see
  // requests handled by other Vercel instances.
  const [uploadsToday, totalMaterials] = await prisma.$transaction([
    prisma.studyMaterial.count({
      where: { userId, createdAt: { gte: new Date(Date.now() - ONE_DAY_MS) } },
    }),
    prisma.studyMaterial.count({ where: { userId } }),
  ]);

  if (totalMaterials >= MAX_MATERIALS_TOTAL) {
    return conflict("MATERIAL_LIMIT_REACHED");
  }
  if (uploadsToday >= MAX_UPLOADS_PER_DAY) {
    return NextResponse.json(
      { error: "UPLOAD_LIMIT_REACHED" },
      { status: 429 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });
  const ownerName = user?.name?.trim() || user?.email || "You";

  const created = await prisma.studyMaterial.create({
    data: {
      title: input.title,
      course: input.course,
      category: input.category,
      privacy: input.privacy,
      fileData: input.fileData,
      fileType: input.fileType,
      ownerName,
      userId,
    },
    select: LIST_SELECT,
  });

  return NextResponse.json(
    { material: toDTO(created, userId) },
    { status: 201 },
  );
}
