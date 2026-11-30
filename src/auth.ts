import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { ALLOWED_EMAIL_DOMAIN, isAllowedEmail } from "@/lib/email-domain";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      // "hd" asks Google to show only IIT accounts; the signIn callback enforces it.
      authorization: { params: { hd: ALLOWED_EMAIL_DOMAIN, prompt: "select_account" } },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async signIn({ profile }) {
      const email = profile?.email;
      if (!profile?.email_verified || !isAllowedEmail(email)) return false;
      // Record the user. Imported lazily so the proxy never opens a DB connection.
      const { upsertUserOnSignIn } = await import("@/lib/users");
      await upsertUserOnSignIn({ email: email!, name: profile.name ?? null, image: (profile.picture as string) ?? null });
      return true;
    },
    async jwt({ token, trigger }) {
      if ((trigger === "signIn" || !token.role) && token.email) {
        const { getRoleByEmail } = await import("@/lib/users");
        token.role = (await getRoleByEmail(token.email)) ?? "student";
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) session.user.role = token.role as string;
      return session;
    },
    authorized({ auth, request }) {
      const publicPaths = ["/signin"];
      if (publicPaths.some((p) => request.nextUrl.pathname.startsWith(p))) return true;
      return !!auth?.user;
    },
  },
});
