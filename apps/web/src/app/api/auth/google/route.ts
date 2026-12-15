import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { buildGoogleOAuthUrl } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto =
    req.headers.get("x-forwarded-proto") ||
    (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");
  const origin = host ? `${proto}://${host}` : req.nextUrl.origin;

  const nextPath = req.nextUrl.searchParams.get("next");
  const safeNext = nextPath && nextPath.startsWith("/") ? nextPath : "/";
  const callbackUrl = `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const oauthUrl = buildGoogleOAuthUrl(callbackUrl);
  if (!oauthUrl) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Supabase Auth is not configured.")}`
    );
  }

  return NextResponse.redirect(oauthUrl);
}
