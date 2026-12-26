import NextAuth from "next-auth";
import Apple from "next-auth/providers/apple";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { findAccountByAppleId, signInWithApple } from "@/server/apple/accounts";
import {
  appleClientSecret,
  appleProfileName,
  isVerified,
} from "@/server/apple/client";
import { APPLE_SERVICES_ID } from "@/server/apple/ids";
import { createAdminClient } from "@/server/db";
import { checkPasswordSignIn } from "@/server/password-sign-in";
import { consumeRateLimit, getClientIp } from "@/server/rate-limit";
import { signedInUserId, upsertGoogleAccount } from "@/server/users";
import { DEMO_VISITOR_ID } from "@/server/demo/ids";
import { findDemoVisitor } from "@/server/demo/refresh";

const WEB_SIGN_IN_IP_LIMIT = {
  scope: "web-signin:ip",
  limit: 20,
  windowSeconds: 15 * 60,
};

const DEMO_SIGN_IN_IP_LIMIT = {
  scope: "demo-signin:ip",
  limit: 30,
  windowSeconds: 15 * 60,
};

// Null until the Apple key is set (server/apple/client.ts): no Apple button.
const appleSecret = appleClientSecret(APPLE_SERVICES_ID);
export const appleSignInAvailable = appleSecret !== null;

export const { handlers, signIn, auth } = NextAuth({
  trustHost: true,
  // Apple returns with a POST from its own site, which leaves out "lax"
  // cookies. NextAuth handles its security cookies itself, but without this
  // one people would land on the home page, not the invite they came from.
  // It only holds a page to return to, and NextAuth checks that it's ours.
  ...(appleSecret && {
    cookies: {
      callbackUrl: {
        options: {
          httpOnly: true,
          sameSite: "none",
          path: "/",
          secure: true,
        },
      },
    },
  }),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    ...(appleSecret
      ? [
          Apple({
            clientId: APPLE_SERVICES_ID,
            clientSecret: appleSecret,
            // The default puts the email in the name when Apple leaves it out.
            profile: (profile) => ({
              id: profile.sub,
              email: profile.email,
              name: appleProfileName(profile),
            }),
          }),
        ]
      : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const { email, password } = credentials ?? {};
        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }

        // Same limits as the mobile sign-in (server/password-sign-in.ts).
        // NextAuth shows one generic error for any null, so a limited
        // attempt reads like a wrong password.
        const db = createAdminClient();
        if (
          !(await consumeRateLimit(
            db,
            WEB_SIGN_IN_IP_LIMIT,
            getClientIp(request.headers)
          ))
        ) {
          return null;
        }
        const result = await checkPasswordSignIn(db, email, password);
        if (result.kind !== "ok") return null;
        const { account } = result;

        return {
          id: account.id,
          email: account.email,
          name: account.name,
          image: account.avatarUrl,
        };
      },
    }),
    // The demo (/demo): no credentials, and it only ever signs in the shared,
    // read-only demo account (server/demo/). Null until the demo club has
    // been built.
    Credentials({
      id: "demo",
      name: "Demo",
      credentials: {},
      async authorize(_credentials, request) {
        const db = createAdminClient();
        if (
          !(await consumeRateLimit(
            db,
            DEMO_SIGN_IN_IP_LIMIT,
            getClientIp(request.headers)
          ))
        ) {
          return null;
        }
        const visitor = await findDemoVisitor(db, DEMO_VISITOR_ID);
        return visitor
          ? { id: visitor.id, email: visitor.email, name: visitor.name }
          : null;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      // Credentials users (password and demo) were already checked in
      // authorize().
      if (account?.type === "credentials") return true;

      if (account?.provider === "apple") {
        try {
          await signInWithApple(createAdminClient(), {
            appleId: account.providerAccountId,
            email: isVerified(profile?.email_verified)
              ? (user.email ?? null)
              : null,
            name: user.name ?? null,
            clientId: APPLE_SERVICES_ID,
            refreshToken: account.refresh_token ?? null,
          });
          return true;
        } catch (error) {
          console.error("Error during Apple sign in:", error);
          return false;
        }
      }

      const googleId = account?.providerAccountId;
      if (!user.email || !user.name || !googleId) return false;
      // Accounts are matched by email, so only trust one Google has verified
      // (the mobile sign-in checks the same, in google-id-token.ts).
      if (profile?.email_verified !== true) return false;

      try {
        await upsertGoogleAccount(createAdminClient(), {
          email: user.email,
          name: user.name,
          image: user.image ?? null,
          googleId,
        });
        return true;
      } catch (error) {
        console.error("Error during sign in:", error);
        return false;
      }
    },
    async jwt({ token, user, account }) {
      // On first sign-in, store our user id in the token.
      if (user) {
        const db = createAdminClient();
        if (account?.provider === "apple") {
          // Apple sends the name only once and the email not always, so take
          // both from our account.
          const found = await findAccountByAppleId(
            db,
            account.providerAccountId
          );
          if (found) {
            token.userId = found.id;
            token.name = found.name;
            token.email = found.email;
          }
          return token;
        }
        const userId = await signedInUserId(db, user, account);
        if (userId) token.userId = userId;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.userId && session.user) {
        session.user.id = token.userId as string;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});
