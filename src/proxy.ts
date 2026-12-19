import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Step 1 only keeps the Supabase session fresh.
// Redirecting signed-out users to /login is added with the auth feature.
export async function proxy(request: NextRequest) {
  const { response } = await updateSession(request);
  return response;
}

export const config = {
  matcher: [
    // Skip static files and images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
