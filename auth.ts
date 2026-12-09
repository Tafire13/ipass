import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { findUserByCredentials } from "./lib/supabase";

const googleClientId = process.env.GOOGLE_CLIENT_ID ?? "";
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";

type GoogleProfileClaims = {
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
          hd: "msu.ac.th",
          prompt: "select_account",
        },
      },
    }),
    CredentialsProvider({
      id: "credentials",
      name: "อีเมลและรหัสผ่าน",
      credentials: {
        email: { label: "อีเมลมหาวิทยาลัย", type: "email" },
        password: { label: "รหัสผ่าน", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase() ?? "";
        const password = credentials?.password ?? "";

        if (!email || !password) {
          return null;
        }

        try {
          const account = await findUserByCredentials(email, password);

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
    async signIn({ account, profile }) {
      if (account?.provider !== "google") {
        return true;
      }

      const { email, email_verified, hd } = (profile ?? {}) as GoogleProfileClaims;
      return (
        typeof email === "string" &&
        email.toLowerCase().endsWith("@msu.ac.th") &&
        email_verified === true &&
        hd === "msu.ac.th"
      );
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
        session.user.role = token.role ?? "STUDENT";
      }
      return session;
    },
  },
};
