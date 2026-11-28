import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/** /dev/* are local layout probes (mock data, no auth) — never serve them from a production build. */
function isDevProbePath(pathname: string) {
  return pathname === "/dev" || pathname.startsWith("/dev/");
}

export async function middleware(request: NextRequest) {
  if (process.env.NODE_ENV === "production" && isDevProbePath(request.nextUrl.pathname)) {
    return new NextResponse("Not Found", { status: 404 });
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
