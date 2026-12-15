import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { setAuthCookies, signUpWithEmailPassword } from "@/lib/auth";
import { jsonWithCors } from "@/lib/cors";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
    };

    const result = await signUpWithEmailPassword({
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      displayName: typeof body.displayName === "string" ? body.displayName : undefined,
    });

    const res = NextResponse.json({ user: result.user }, { status: 201 });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not sign up";
    return jsonWithCors({ error: message }, { status: 400 });
  }
}
