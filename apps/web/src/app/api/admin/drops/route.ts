import type { NextRequest } from "next/server";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { createDrop } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { name?: string };
    const name = String(body.name ?? "").trim();
    if (!name) {
      return jsonWithCors({ error: "Drop name is required" }, { status: 400 });
    }

    const result = await createDrop(name);
    return jsonWithCors(result, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create drop";
    return jsonWithCors({ error: message }, { status: 400 });
  }
}
