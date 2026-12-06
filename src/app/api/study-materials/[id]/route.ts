import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import {
  forbidden,
  invalid,
  isAdminUser,
  notFound,
  readJson,
  requireUserId,
  unauthorized,
} from "@/lib/api";

const privacySchema = z.object({ privacy: z.enum(["private", "public"]) });

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const { id } = await params;

  const parsed = privacySchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(parsed.error);

  // Owner-only, and the ownership check is part of the write itself.
  const updated = await prisma.studyMaterial.updateMany({
    where: { id, userId },
    data: { privacy: parsed.data.privacy },
  });

  if (updated.count === 0) return notFound();

  return NextResponse.json({ ok: true, privacy: parsed.data.privacy });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const { id } = await params;
  const admin = await isAdminUser(userId);

  // The ownership check runs inside the delete for non-admins, so a concurrent
  // transfer cannot slip between the check and the write.
  const deleted = await prisma.studyMaterial.deleteMany({
    where: admin ? { id } : { id, userId },
  });

  if (deleted.count === 0) {
    if (!admin) {
      const exists = await prisma.studyMaterial.count({ where: { id } });
      if (exists > 0) return forbidden();
    }
    return notFound();
  }

  return NextResponse.json({ ok: true });
}
