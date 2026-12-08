import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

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
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ profile }) {
      const { email, email_verified, hd } = (profile ?? {}) as GoogleProfileClaims;
      return (
        typeof email === "string" &&
        email.toLowerCase().endsWith("@msu.ac.th") &&
        email_verified === true &&
        hd === "msu.ac.th"
      );
    },
  },
};
