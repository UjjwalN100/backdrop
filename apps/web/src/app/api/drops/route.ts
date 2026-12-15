import { listDropDetails } from "@/lib/catalog";
import { corsPreflightResponse, jsonWithCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET() {
  const dropDetails = await listDropDetails();
  return jsonWithCors({
    drops: dropDetails.map((d) => d.name),
    dropDetails,
  });
}
