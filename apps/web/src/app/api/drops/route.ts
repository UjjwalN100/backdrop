import { listDrops } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET() {
  const drops = await listDrops();
  return jsonWithCors({ drops });
}
