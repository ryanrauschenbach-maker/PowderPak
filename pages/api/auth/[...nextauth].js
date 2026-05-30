import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";

const ALLOWED = (process.env.ALLOWED_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET
    })
  ],
  secret: process.env.NEXTAUTH_SECRET,
  callbacks: {
    async signIn({ user }) {
      if (!user?.email) return false;
      return ALLOWED.length === 0 || ALLOWED.includes(user.email.toLowerCase());
    },
    async session({ session }) {
      return session;
    }
  },
  pages: { signIn: "/signin" }
};

export default NextAuth(authOptions);
