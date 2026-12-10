import type { NextRequest } from "next/server";
import { getStorageStatus } from "@/lib/cloud-config";
import { createCloudinaryUploadSignature } from "@/lib/cloud-catalog";
import { checkSubmissionRateLimit, getRequestIp } from "@/lib/community-limit";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(req: NextRequest) {
  const ip = getRequestIp(req);
  const limit = checkSubmissionRateLimit(ip);
  if (!limit.allowed) {
    return jsonWithCors(
      { error: "Submission limit reached (6 per hour). Please try again later." },
      { status: 429 }
    );
  }

  if (!getStorageStatus().cloudEnabled) {
    return jsonWithCors({ mode: "local" });
  }

  return jsonWithCors(createCloudinaryUploadSignature("backdrop/pending"));
}
