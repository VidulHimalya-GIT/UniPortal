export { auth as proxy } from "@/auth";

export const config = {
  // Skip auth routes, static files and images.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
