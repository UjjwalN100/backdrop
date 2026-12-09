import crypto from "node:crypto";

export function getExpectedAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || "backdrop2026";
}

export function verifyAdminPasscode(provided: string | null | undefined): boolean {
  if (!provided) return false;
  const expected = getExpectedAdminPasscode();
  const a = Buffer.from(provided.trim(), "utf-8");
  const b = Buffer.from(expected, "utf-8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
