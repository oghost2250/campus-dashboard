import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Readiness probe for uptime monitors.
 *
 * Returns 200 only when the application can reach Postgres. The public payload
 * deliberately exposes nothing beyond status and database state: uptime and
 * query latency are useful internals, not information for anonymous callers.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      { status: "ok", database: "up" },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error("[health] database check failed:", error);

    return NextResponse.json(
      { status: "degraded", database: "down" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
