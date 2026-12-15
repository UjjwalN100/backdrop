import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { loginWithEmailPassword, setAuthCookies } from "@/lib/auth";
import { jsonWithCors } from "@/lib/cors";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const result = await loginWithEmailPassword({
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
    });

    const res = NextResponse.json({ user: result.user });
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid credentials";
    return jsonWithCors({ error: message }, { status: 401 });
  }
}
