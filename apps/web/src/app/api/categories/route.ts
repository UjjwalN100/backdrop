import { listCategories } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET() {
  const categories = await listCategories();
  return jsonWithCors({ categories });
}
