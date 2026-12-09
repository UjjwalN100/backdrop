import type { NextRequest } from "next/server";
import {
  checkAdminRateLimit,
  recordAdminAuthAttempt,
  verifyAdminPasscode,
} from "@/lib/admin-auth";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkAdminRateLimit(ip);
  if (!limit.allowed) {
    return jsonWithCors(
      {
        error: `Too many failed attempts. Try again in ${Math.ceil(
          limit.retryAfterSeconds / 60
        )} minute(s).`,
      },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as { passcode?: string };
    const passcode = body.passcode ?? req.headers.get("x-admin-passcode");
    const valid = verifyAdminPasscode(passcode);
    recordAdminAuthAttempt(ip, valid);

    if (!valid) {
      return jsonWithCors({ error: "Incorrect passcode." }, { status: 401 });
    }
    return jsonWithCors({ ok: true });
  } catch {
    return jsonWithCors({ error: "Invalid request" }, { status: 400 });
  }
}
