import type { NextRequest } from "next/server";
import { verifyAdminPasscode } from "@/lib/admin-auth";
import { createCategory, deleteCategory } from "@/lib/catalog";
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
      return jsonWithCors(
        { error: "Category name is required" },
        { status: 400 }
      );
    }

    const result = await createCategory(name);
    return jsonWithCors(result, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create category";
    return jsonWithCors({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const passcode = req.headers.get("x-admin-passcode");
  if (!verifyAdminPasscode(passcode)) {
    return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      moveTo?: string;
    };
    const name = String(body.name ?? req.nextUrl.searchParams.get("name") ?? "").trim();
    const moveTo =
      typeof body.moveTo === "string"
        ? body.moveTo.trim()
        : req.nextUrl.searchParams.get("moveTo")?.trim();

    if (!name) {
      return jsonWithCors(
        { error: "Category name is required" },
        { status: 400 }
      );
    }

    const result = await deleteCategory(name, moveTo);
    return jsonWithCors(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete category";
    return jsonWithCors({ error: message }, { status: 400 });
  }
}
