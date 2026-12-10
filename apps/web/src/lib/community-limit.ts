import type { NextRequest } from "next/server";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_SUBMISSIONS_PER_WINDOW = 6;

const submissionsByIp = new Map<string, number[]>();

export function getRequestIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export function checkSubmissionRateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const timestamps = (submissionsByIp.get(ip) ?? []).filter(
    (ts) => now - ts < WINDOW_MS
  );
  submissionsByIp.set(ip, timestamps);

  if (timestamps.length >= MAX_SUBMISSIONS_PER_WINDOW) {
    return { allowed: false, remaining: 0 };
  }

  return {
    allowed: true,
    remaining: MAX_SUBMISSIONS_PER_WINDOW - timestamps.length,
  };
}

export function recordSubmissionHit(ip: string): void {
  const now = Date.now();
  const timestamps = (submissionsByIp.get(ip) ?? []).filter(
    (ts) => now - ts < WINDOW_MS
  );
  timestamps.push(now);
  submissionsByIp.set(ip, timestamps);
}
