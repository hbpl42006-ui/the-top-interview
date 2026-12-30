import type { NextAuthConfig } from "next-auth";

/** Staff and admin sessions expire after 30 minutes without activity. */
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * Edge-safe Auth.js config used by proxy. It must NOT import code
 * that needs the Node runtime. Only the JWT session cookie is read here.
 * The Credentials provider is added on top of this config in src/auth.ts.
 */
export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/admin/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 60,
  },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = Boolean(auth?.user && auth.accessToken && !auth.expired);
      const { pathname } = request.nextUrl;
      const isProtected =
        (pathname.startsWith("/admin") && pathname !== "/admin/login") ||
        (pathname.startsWith("/staff") && pathname !== "/staff/login");
      if (isProtected) return isLoggedIn;
      return true;
    },
    async jwt({ token, user }) {
      const now = Date.now();
      if (user) {
        token.role = user.role;
        token.id = user.id;
        token.mustChangePassword = Boolean(user.mustChangePassword);
        token.accessToken = user.accessToken;
        token.refreshToken = user.refreshToken;
        token.lastActive = now;
        return token;
      }

      // Enforce 30-minute idle timeout on the session JWT.
      if (token.lastActive && now - token.lastActive > IDLE_TIMEOUT_MS) {
        token.accessToken = undefined;
        token.refreshToken = undefined;
        return token;
      }
      token.lastActive = now;

      if (token.refreshToken && token.accessToken) {
        try {
          const payloadBase64 = (token.accessToken as string).split(".")[1];
          const decodedJson = Buffer.from(payloadBase64, "base64").toString();
          const decoded = JSON.parse(decodedJson);
          if (now >= decoded.exp * 1000 - 15_000) {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/auth/refresh/`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ refresh: token.refreshToken }),
            });
            if (res.ok) {
              const tokens = await res.json();
              token.accessToken = tokens.access;
              if (tokens.refresh) token.refreshToken = tokens.refresh;
            } else {
              token.accessToken = undefined;
              token.refreshToken = undefined;
            }
          }
        } catch {
          // ignore decoding errors and let the API reject invalid tokens
        }
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
        session.accessToken = token.accessToken;
        session.expired = !token.accessToken;
      }
      return session;
    },
  },
  providers: [],
};
