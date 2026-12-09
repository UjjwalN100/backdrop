import type { NextRequest } from "next/server";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { passcode?: string };
    const passcode = body.passcode ?? req.headers.get("x-admin-passcode");
    if (!verifyAdminPasscode(passcode)) {
      return jsonWithCors({ error: "Invalid admin passcode" }, { status: 401 });
    }
    return jsonWithCors({ ok: true });
  } catch {
    return jsonWithCors({ error: "Invalid request" }, { status: 400 });
  }
}
