import { NextResponse, type NextRequest } from "next/server";
import { authRedirect } from "@/lib/auth/redirect";
import { updateSession } from "@/lib/supabase/proxy";

// Refreshes the Supabase session on every request, then sends signed-out
// users to /login. This is an optimistic check: pages and actions still
// verify the user themselves (getCurrentUser), and the database enforces RLS.
export async function proxy(request: NextRequest) {
  const { response, claims } = await updateSession(request);

  const target = authRedirect(
    request.nextUrl.pathname,
    request.nextUrl.search,
    Boolean(claims?.sub),
  );
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  // Keep any refreshed or cleared auth cookies.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === "cache-control" || key.toLowerCase() === "expires" || key.toLowerCase() === "pragma") {
      redirect.headers.set(key, value);
    }
  });
  return redirect;
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
