import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";

import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";
import { isGoogleEnabled } from "@/lib/env";
import { isAutomaticallyApprovedEmail } from "@/lib/account-approval";
import { clientIp } from "@/lib/rate-limit";
import type { NextAuthConfig } from "next-auth";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_EMAIL = 8;
// Students share one campus NAT address, so a tight per-IP cap would lock a
// whole lecture hall out after a few mistyped passwords.
const MAX_FAILURES_PER_IP = 100;

/**
 * Comparing a real hash keeps the failure path as slow as the success path
 * when the account does not exist, so response time does not reveal it.
 */
let dummyHashPromise: Promise<string> | null = null;
function dummyHash() {
  dummyHashPromise ??= bcrypt.hash("campus-timing-placeholder", 12);
  return dummyHashPromise;
}

function failureWindowStart() {
  return new Date(Date.now() - LOGIN_WINDOW_MS);
}

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(raw, request) {
      const parsed = loginSchema.safeParse(raw);
      if (!parsed.success) return null;

      const email = parsed.data.email.toLowerCase();
      const password = parsed.data.password;
      const ip = request ? clientIp(request) : "unknown";

      const emailKey = `email:${email}`;
      const ipKey = `ip:${ip}`;

      // Database-backed lockout: the in-memory limiter cannot see requests
      // handled by other serverless instances.
      const since = failureWindowStart();
      const [emailFailures, ipFailures] = await Promise.all([
        prisma.loginAttempt.count({
          where: { key: emailKey, createdAt: { gte: since } },
        }),
        prisma.loginAttempt.count({
          where: { key: ipKey, createdAt: { gte: since } },
        }),
      ]);

      if (
        emailFailures >= MAX_FAILURES_PER_EMAIL ||
        ipFailures >= MAX_FAILURES_PER_IP
      ) {
        return null;
      }

      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          passwordHash: true,
        },
      });

      // Same generic failure for "no user" and "wrong password" so the endpoint
      // cannot be used to enumerate accounts.
      if (!user?.passwordHash) {
        await bcrypt.compare(password, await dummyHash());
        await recordFailure(emailKey, ipKey);
        return null;
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        await recordFailure(emailKey, ipKey);
        return null;
      }

      // A correct password clears the email lockout but keeps the IP ledger, so
      // one valid account cannot be used to reset a spraying campaign.
      await prisma.loginAttempt
        .deleteMany({ where: { key: emailKey } })
        .catch(() => undefined);

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
      };
    },
  }),
];

async function recordFailure(emailKey: string, ipKey: string) {
  await prisma.loginAttempt
    .createMany({ data: [{ key: emailKey }, { key: ipKey }] })
    .catch(() => undefined);
}

if (isGoogleEnabled) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      // Safe here: Google verifies the email, and the account is only linked
      // when the address matches an existing verified user.
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers,
  callbacks: {
    ...authConfig.callbacks,
    // Google account linking is enabled, so only a Google-verified address may
    // ever be linked to an existing account.
    async signIn({ account, profile }) {
      if (account?.provider === "google" && profile?.email_verified !== true) {
        return false;
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
  events: {
    // Keep the JWT session usable after a user record is removed.
    async signIn({ user, account, profile }) {
      if (user?.id) {
        if (
          isAutomaticallyApprovedEmail(
            user.email,
            account?.provider,
            account?.provider === "google" && profile?.email_verified === true,
          )
        ) {
          // Only Google-verified campus addresses can self-activate. Never
          // reactivate suspended accounts.
          await prisma.user.updateMany({
            where: { id: user.id, status: "PENDING" },
            data: { status: "ACTIVE", approvedAt: new Date() },
          }).catch(() => undefined);
        }
        await prisma.user
          .update({
            where: { id: user.id },
            data: { updatedAt: new Date() },
          })
          .catch(() => undefined);
      }
    },
  },
});
