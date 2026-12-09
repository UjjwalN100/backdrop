import { listWallpapers } from "@/lib/catalog";
import { getStorageStatus } from "@/lib/cloud-config";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET() {
  const storage = getStorageStatus();
  const items = await listWallpapers();
  return jsonWithCors({
    status: "ok",
    app: "Backdrop",
    count: items.length,
    storage,
  });
}
