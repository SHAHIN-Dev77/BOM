import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async session({ session, token }) {
      if (token?.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { id: true, role: true, allowedSeries: true },
          });
          if (dbUser && session.user) {
            (session.user as any).role = dbUser.role;
            (session.user as any).id = dbUser.id;
            (session.user as any).allowedSeries = dbUser.allowedSeries;
          }
        } catch (error) {
          console.error("Session verification DB error:", error);
        }
      }
      return session;
    },
  },
  providers: [
    Credentials({
      async authorize(credentials) {
        if (!credentials?.hrmsId || !credentials?.password) return null;

        try {
          const user = await prisma.user.findUnique({
            where: { hrmsId: credentials.hrmsId as string },
          });

          if (!user || !user.password) return null;

          const isPasswordValid = await bcrypt.compare(
            credentials.password as string,
            user.password
          );

          if (!isPasswordValid) return null;

          return {
            id: user.id,
            name: user.name,
            role: user.role,
            allowedSeries: user.allowedSeries,
          };
        } catch (error) {
          console.error("AUTH_ERROR:", error);
          return null;
        }
      },
    }),
  ],
});
