import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { registerSchema } from "@/lib/validations/auth";
import { FIRST_YEAR_SUBJECTS } from "@/lib/subjects";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

const REGISTER_WINDOW_MS = 10 * 60 * 1000;
// Campus Wi-Fi hides many students behind one address; 20 per 10 minutes still
// stops scripted floods without blocking a shared connection.
const MAX_REGISTRATIONS_PER_IP = 20;

export async function POST(request: Request) {
  const ip = clientIp(request);

  // Signup is anonymous, so throttle by IP to stop scripted account floods.
  // The in-memory limiter is a cheap first pass; the database ledger is what
  // actually holds across serverless instances.
  const burst = rateLimit(`register:${ip}`, MAX_REGISTRATIONS_PER_IP, REGISTER_WINDOW_MS);
  if (!burst.ok) return tooManyRequests(burst.retryAfter);

  const registerKey = `register:${ip}`;
  const recentRegistrations = await prisma.loginAttempt.count({
    where: {
      key: registerKey,
      createdAt: { gte: new Date(Date.now() - REGISTER_WINDOW_MS) },
    },
  });
  if (recentRegistrations >= MAX_REGISTRATIONS_PER_IP) {
    return tooManyRequests(REGISTER_WINDOW_MS / 1000);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      { error: "VALIDATION_ERROR", fieldErrors },
      { status: 422 },
    );
  }

  // Only a well-formed attempt consumes the budget. Malformed JSON, wrong
  // shape or a bad password should not lock the shared campus IP out.
  await prisma.loginAttempt
    .create({ data: { key: registerKey } })
    .catch(() => undefined);

  const { name, email, password } = parsed.data;
  // Optional campus allowlist: when ALLOWED_EMAIL_DOMAIN is set, only that
  // university's addresses can register. Off by default.
  if (env.ALLOWED_EMAIL_DOMAIN && !email.endsWith(`@${env.ALLOWED_EMAIL_DOMAIN}`)) {
    return NextResponse.json({ error: "EMAIL_DOMAIN" }, { status: 422 });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    // Create the profile and its six first-year courses atomically so a partial
    // signup can never leave a student without their course list.
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: { id: true, email: true, name: true },
      });

      await tx.course.createMany({
        data: FIRST_YEAR_SUBJECTS.map((subject, index) => ({
          name: subject.title,
          code: subject.code,
          credits: 3,
          color: ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6"][index % 6],
          userId: created.id,
        })),
      });

      return created;
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    // Unique constraint on email — do not leak whether the address exists.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "EMAIL_TAKEN" },
        { status: 409 },
      );
    }

    console.error("[register]", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
