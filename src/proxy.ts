import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

export const proxy = auth((req) => {
  const isLoggedIn = !!req.auth;
  const { nextUrl } = req;
  console.log("Middleware path:", nextUrl.pathname, "isLoggedIn:", isLoggedIn);

  const isProtectedRoute = nextUrl.pathname.startsWith("/parts/new") || 
                          nextUrl.pathname.startsWith("/builder");

  if (isProtectedRoute && !isLoggedIn) {
    console.log("Redirecting to login from:", nextUrl.pathname);
    return Response.redirect(new URL("/login", nextUrl));
  }
});

export const config = {
  matcher: ["/builder/:path*", "/parts/new/:path*"],
};
