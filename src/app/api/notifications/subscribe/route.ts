import { NextResponse } from "next/server";

import { invalid, readJson, requireUserId, unauthorized } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { pushSubscriptionSchema } from "@/lib/validations/notifications";

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = pushSubscriptionSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalid(parsed.error);

  const { endpoint, keys, userAgent } = parsed.data;

  // A browser endpoint identifies one device, not one account. If the row is
  // already owned by somebody else (shared computer, account switch), it must
  // not be silently reassigned: that would hand this user's notifications to
  // the other account's device. Drop the stale row and start a fresh one.
  const existing = await prisma.pushSubscription.findUnique({
    where: { endpoint },
    select: { id: true, userId: true },
  });

  if (existing && existing.userId !== userId) {
    await prisma.pushSubscription
      .deleteMany({ where: { id: existing.id, userId: existing.userId } })
      .catch(() => undefined);
  }

  const subscription = await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: {
      // update only ever runs for the same user's row; the foreign row above
      // was removed, so this branch creates a new subscription instead.
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: userAgent ?? null,
    },
    create: {
      userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: userAgent ?? null,
    },
    select: { id: true },
  });

  return NextResponse.json({ subscribed: true, id: subscription.id });
}

/**
 * Unsubscribe. Scoped to the caller — an endpoint string alone is not proof of
 * ownership. Without `?endpoint=` every subscription of this user is removed,
 * which is what "turn alarms off on this device" expects.
 */
export async function DELETE(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const endpoint = new URL(request.url).searchParams.get("endpoint")?.trim();

  const deleted = await prisma.pushSubscription.deleteMany({
    where: endpoint ? { endpoint, userId } : { userId },
  });

  return NextResponse.json({ subscribed: false, removed: deleted.count });
}
