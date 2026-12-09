import crypto from "node:crypto";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

interface AttemptRecord {
  failures: number;
  lockedUntil: number;
}

const attemptsByIp = new Map<string, AttemptRecord>();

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

export function checkAdminRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const record = attemptsByIp.get(ip);
  if (!record) return { allowed: true, retryAfterSeconds: 0 };

  if (record.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
    };
  }

  if (record.lockedUntil > 0 && record.lockedUntil <= now) {
    attemptsByIp.delete(ip);
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordAdminAuthAttempt(ip: string, success: boolean): void {
  if (success) {
    attemptsByIp.delete(ip);
    return;
  }

  const now = Date.now();
  const current = attemptsByIp.get(ip) ?? { failures: 0, lockedUntil: 0 };
  const failures = current.failures + 1;
  attemptsByIp.set(ip, {
    failures,
    lockedUntil: failures >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0,
  });
}
