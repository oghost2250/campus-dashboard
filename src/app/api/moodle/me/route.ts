import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized } from "@/lib/api";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, moodleToken: true, moodleUrl: true },
  });

  if (!user) return unauthorized();

  // The raw Moodle token never leaves the server; the client only needs to
  // know whether a connection exists.
  return NextResponse.json({
    email: user.email,
    moodleUrl: user.moodleUrl ?? null,
    hasToken: Boolean(user.moodleToken),
  });
}
