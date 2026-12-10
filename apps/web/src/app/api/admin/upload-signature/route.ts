import type { NextRequest } from "next/server";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { getStorageStatus } from "@/lib/cloud-config";
import { createCloudinaryUploadSignature } from "@/lib/cloud-catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  if (!getStorageStatus().cloudEnabled) {
    return jsonWithCors({ mode: "local" });
  }

  return jsonWithCors(createCloudinaryUploadSignature());
}
