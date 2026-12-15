import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  getAuthenticatedSession,
  isSupabaseAuthEnabled,
  setAuthCookies,
  verifyAndSyncAccessToken,
} from "@/lib/auth";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAuthenticatedSession(req);
    const res = NextResponse.json({
      user: session?.user ?? null,
      supabaseAuthEnabled: isSupabaseAuthEnabled(),
    });
    if (session?.refreshed) {
      setAuthCookies(
        res,
        session.refreshed.accessToken,
        session.refreshed.refreshToken
      );
    }
    return res;
  } catch {
    return jsonWithCors({
      user: null,
      supabaseAuthEnabled: isSupabaseAuthEnabled(),
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      accessToken?: string;
      refreshToken?: string;
    };
    const accessToken = String(body.accessToken ?? "").trim();
    const refreshToken =
      typeof body.refreshToken === "string" ? body.refreshToken.trim() : undefined;

    if (!accessToken) {
      return jsonWithCors({ error: "Access token is required" }, { status: 400 });
    }

    const verified = await verifyAndSyncAccessToken(accessToken, refreshToken);
    if (!verified) {
      return jsonWithCors(
        { error: "Invalid or expired sign-in token" },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ user: verified.user });
    setAuthCookies(res, verified.accessToken, verified.refreshToken);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Authentication failed";
    return jsonWithCors({ error: message }, { status: 400 });
  }
}
