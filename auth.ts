import type { NextAuthOptions } from "next-auth";
import { createHash, timingSafeEqual } from "node:crypto";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { findUserByCredentials, signInWithGoogle } from "./lib/supabase";

const googleClientId = process.env.GOOGLE_CLIENT_ID ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";

const ALLOWED_GOOGLE_DOMAIN = "msu.ac.th";
const demoEmail = "ipass.teacher@msu.ac.th";
const demoId = "local-demo-instructor";
const demoHash = process.env.NODE_ENV === "development" && !process.env.SUPABASE_URL && !process.env.SUPABASE_PUBLISHABLE_KEY ? process.env.IPASS_DEMO_INSTRUCTOR_HASH : undefined;

type GoogleProfileClaims = {
  sub?: string;
  name?: string;
  email?: string;
  email_verified?: boolean;
  hd?: string;
};

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      authorization: {
        params: {
          hd: ALLOWED_GOOGLE_DOMAIN,
          prompt: "select_account",
        },
      },
    }),
    CredentialsProvider({
      id: "credentials",
      name: "บัญชี IPASS",
      credentials: {
        identifier: { label: "รหัสนิสิตหรืออีเมลมหาวิทยาลัย", type: "text" },
        password: { label: "รหัสผ่าน", type: "password" },
      },
      async authorize(credentials) {
        const identifier = credentials?.identifier?.trim() ?? "";
        const password = credentials?.password ?? "";

        if (!identifier || !password) {
          return null;
        }

        if (demoHash && identifier.toLowerCase() === demoEmail) {
          const digest = createHash("sha256").update(password).digest();
          if (!/^[a-f0-9]{64}$/.test(demoHash) || !timingSafeEqual(digest, Buffer.from(demoHash, "hex"))) {
            return null;
          }
          return { id: demoId, email: demoEmail, name: "อาจารย์ทดสอบ", role: "INSTRUCTOR" };
        }

        try {
          const account = await findUserByCredentials(identifier, password);

          if (!account || account.status !== "ACTIVE") {
            return null;
          }

          return {
            id: String(account.user_id),
            email: account.email,
            name: account.fullname,
            role: account.role,
          };
        } catch (error) {
          console.error("[auth] credentials sign-in failed", error);
          return null;
        }
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") {
        return true;
      }

      const claims = (profile ?? {}) as GoogleProfileClaims;
      const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
      const googleSub = typeof claims.sub === "string" ? claims.sub.trim() : "";

      // Only verified @msu.ac.th Workspace accounts may sign in.
      if (!email.endsWith(`@${ALLOWED_GOOGLE_DOMAIN}`) || claims.email_verified !== true) {
        return false;
      }

      if (claims.hd && claims.hd !== ALLOWED_GOOGLE_DOMAIN) {
        return false;
      }

      if (!googleSub) {
        return false;
      }

      try {
        const record = await signInWithGoogle({
          email,
          googleSub,
          fullname: typeof claims.name === "string" ? claims.name : "",
        });

        if (record.status !== "ACTIVE") {
          return false;
        }

        // The same user object reaches the jwt callback, so the database
        // identity and role are persisted into the session token.
        user.id = String(record.user_id);
        user.email = record.email;
        user.name = record.fullname;
        user.role = record.role;

        return true;
      } catch (error) {
        console.error("[auth] google sign-in failed", error);
        return false;
      }
    },
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.role = user.role ?? "STUDENT";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId ?? token.sub ?? "";
        session.user.role = session.user.id === demoId && !demoHash ? "STUDENT" : token.role ?? "STUDENT";
      }
      return session;
    },
  },
};
