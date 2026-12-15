import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { UserProfile } from "@backdrop/shared";
import { WPOINT_PREMIUM_COST } from "@backdrop/shared";
import { getStorageStatus } from "./cloud-config";

const AUTH_COOKIE = "wallry_auth_token";
const REFRESH_COOKIE = "wallry_refresh_token";
const WALLETS_FILE = path.join(process.cwd(), "data", "wallets.json");

interface LocalUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  wpoints: number;
  unlockedWallpaperIds: string[];
  createdAt: string;
}

interface WalletRow {
  user_id: string;
  email: string;
  display_name: string | null;
  wpoints: number;
  unlocked_wallpaper_ids: string[] | null;
}

function getSupabaseOrigin(): string | null {
  const raw = process.env.SUPABASE_URL?.trim();
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? new URL(raw).origin : raw;
}

function getSupabaseAdminClient() {
  const origin = getSupabaseOrigin();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!origin || !key) {
    throw new Error("Supabase configuration is incomplete.");
  }
  return createClient(origin, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function hashLocalPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function getLocalSigningSecret(): string {
  return (
    process.env.ADMIN_PASSCODE?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "wallry-local-auth-secret"
  );
}

function signLocalToken(userId: string): string {
  const sig = crypto
    .createHmac("sha256", getLocalSigningSecret())
    .update(userId)
    .digest("hex");
  return `local.${userId}.${sig}`;
}

function verifyLocalToken(token: string): string | null {
  if (!token.startsWith("local.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, userId, sig] = parts;
  if (!userId || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getLocalSigningSecret())
    .update(userId)
    .digest("hex");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  return crypto.timingSafeEqual(sigBuf, expBuf) ? userId : null;
}

async function readLocalWallets(): Promise<LocalUserRecord[]> {
  try {
    const raw = await fs.readFile(WALLETS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalUserRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalWallets(records: LocalUserRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(WALLETS_FILE), { recursive: true });
  await fs.writeFile(WALLETS_FILE, JSON.stringify(records, null, 2), "utf-8");
}

function localToProfile(record: LocalUserRecord): UserProfile {
  return {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    wpoints: record.wpoints,
    unlockedWallpaperIds: record.unlockedWallpaperIds ?? [],
  };
}

function rowToProfile(
  row: WalletRow,
  fallbackEmail = "",
  fallbackName = "Creator"
): UserProfile {
  return {
    id: row.user_id,
    email: row.email || fallbackEmail,
    displayName: row.display_name || fallbackName,
    wpoints: Math.max(0, row.wpoints ?? 0),
    unlockedWallpaperIds: Array.isArray(row.unlocked_wallpaper_ids)
      ? row.unlocked_wallpaper_ids
      : [],
  };
}

function extractDisplayName(
  email?: string | null,
  metadata?: Record<string, unknown> | null
): string {
  const raw =
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    (typeof metadata?.name === "string" && metadata.name) ||
    (typeof metadata?.user_name === "string" && metadata.user_name) ||
    (email ? email.split("@")[0] : "");
  return raw.trim().slice(0, 40) || "Creator";
}

export async function ensureSupabaseWalletProfile(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): Promise<UserProfile> {
  const supabase = getSupabaseAdminClient();
  const email = (user.email ?? "").trim();
  const displayName = extractDisplayName(email, user.user_metadata);

  const { data: existing, error: fetchErr } = await supabase
    .from("user_wallets")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing && !fetchErr) {
    const row = existing as WalletRow;
    if ((!row.email && email) || (!row.display_name && displayName)) {
      const { data: patched } = await supabase
        .from("user_wallets")
        .update({
          ...(email ? { email } : {}),
          ...(displayName ? { display_name: displayName } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .select("*")
        .maybeSingle();
      if (patched) {
        return rowToProfile(patched as WalletRow, email, displayName);
      }
    }
    return rowToProfile(row, email, displayName);
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("user_wallets")
    .upsert(
      {
        user_id: user.id,
        email,
        display_name: displayName,
        wpoints: 0,
        unlocked_wallpaper_ids: [],
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .maybeSingle();

  if (inserted && !insertErr) {
    return rowToProfile(inserted as WalletRow, email, displayName);
  }

  // Graceful fallback if user_wallets SQL migration hasn't been executed yet
  return {
    id: user.id,
    email,
    displayName,
    wpoints: 0,
    unlockedWallpaperIds: [],
  };
}

export function setAuthCookies(
  res: NextResponse,
  accessToken: string,
  refreshToken?: string
) {
  const secure = process.env.NODE_ENV === "production";
  const maxAge = 60 * 60 * 24 * 30;
  res.cookies.set(AUTH_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge,
  });
  if (refreshToken) {
    res.cookies.set(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure,
      maxAge,
    });
  }
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(AUTH_COOKIE, "", { path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { path: "/", maxAge: 0 });
}

export function isSupabaseAuthEnabled(): boolean {
  return getStorageStatus().supabaseConfigured;
}

export function buildGoogleOAuthUrl(callbackUrl: string): string | null {
  const origin = getSupabaseOrigin();
  if (!origin) return null;
  const params = new URLSearchParams({
    provider: "google",
    redirect_to: callbackUrl,
  });
  return `${origin}/auth/v1/authorize?${params.toString()}`;
}

export async function verifyAndSyncAccessToken(
  accessToken: string,
  refreshToken?: string
): Promise<{
  user: UserProfile;
  accessToken: string;
  refreshToken?: string;
} | null> {
  if (!isSupabaseAuthEnabled()) {
    const localId = verifyLocalToken(accessToken);
    if (!localId) return null;
    const records = await readLocalWallets();
    const found = records.find((r) => r.id === localId);
    if (!found) return null;
    return {
      user: localToProfile(found),
      accessToken,
    };
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (!error && data.user) {
    const profile = await ensureSupabaseWalletProfile(data.user);
    return {
      user: profile,
      accessToken,
      refreshToken,
    };
  }

  if (refreshToken) {
    const { data: refreshData, error: refreshErr } =
      await supabase.auth.refreshSession({ refresh_token: refreshToken });
    if (!refreshErr && refreshData.session && refreshData.user) {
      const profile = await ensureSupabaseWalletProfile(refreshData.user);
      return {
        user: profile,
        accessToken: refreshData.session.access_token,
        refreshToken: refreshData.session.refresh_token,
      };
    }
  }

  return null;
}

export async function getAuthenticatedSession(req?: NextRequest): Promise<{
  user: UserProfile;
  refreshed?: { accessToken: string; refreshToken?: string };
} | null> {
  let token: string | undefined;
  let refresh: string | undefined;

  if (req) {
    token = req.cookies.get(AUTH_COOKIE)?.value;
    refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  } else {
    const store = await cookies();
    token = store.get(AUTH_COOKIE)?.value;
    refresh = store.get(REFRESH_COOKIE)?.value;
  }

  if (!token) return null;

  const verified = await verifyAndSyncAccessToken(token, refresh);
  if (!verified) return null;

  const didRefresh = verified.accessToken !== token;
  return {
    user: verified.user,
    ...(didRefresh
      ? {
          refreshed: {
            accessToken: verified.accessToken,
            refreshToken: verified.refreshToken,
          },
        }
      : {}),
  };
}

export async function getAuthenticatedUser(
  req?: NextRequest
): Promise<UserProfile | null> {
  const session = await getAuthenticatedSession(req);
  return session?.user ?? null;
}

export async function signUpWithEmailPassword(input: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{
  user: UserProfile;
  accessToken: string;
  refreshToken?: string;
}> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const displayName =
    input.displayName?.trim().slice(0, 40) || email.split("@")[0] || "Creator";

  if (!email || !email.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  if (!isSupabaseAuthEnabled()) {
    const records = await readLocalWallets();
    if (records.some((r) => r.email.toLowerCase() === email)) {
      throw new Error("An account with this email already exists.");
    }
    const id = `usr-${crypto.randomBytes(6).toString("hex")}`;
    const created: LocalUserRecord = {
      id,
      email,
      passwordHash: hashLocalPassword(password),
      displayName,
      wpoints: 0,
      unlockedWallpaperIds: [],
      createdAt: new Date().toISOString(),
    };
    records.push(created);
    await writeLocalWallets(records);
    return {
      user: localToProfile(created),
      accessToken: signLocalToken(id),
    };
  }

  const supabase = getSupabaseAdminClient();
  const { data: created, error: createErr } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: displayName,
        name: displayName,
      },
    });

  if (createErr || !created.user) {
    throw new Error(createErr?.message || "Could not create account.");
  }

  const { data: signInData, error: signInErr } =
    await supabase.auth.signInWithPassword({ email, password });

  if (signInErr || !signInData.session || !signInData.user) {
    throw new Error(signInErr?.message || "Account created, please sign in.");
  }

  const profile = await ensureSupabaseWalletProfile(signInData.user);
  return {
    user: profile,
    accessToken: signInData.session.access_token,
    refreshToken: signInData.session.refresh_token,
  };
}

export async function loginWithEmailPassword(input: {
  email: string;
  password: string;
}): Promise<{
  user: UserProfile;
  accessToken: string;
  refreshToken?: string;
}> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    throw new Error("Email and password are required.");
  }

  if (!isSupabaseAuthEnabled()) {
    const records = await readLocalWallets();
    const found = records.find((r) => r.email.toLowerCase() === email);
    if (!found || found.passwordHash !== hashLocalPassword(password)) {
      throw new Error("Invalid email or password.");
    }
    return {
      user: localToProfile(found),
      accessToken: signLocalToken(found.id),
    };
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session || !data.user) {
    throw new Error(error?.message || "Invalid email or password.");
  }

  const profile = await ensureSupabaseWalletProfile(data.user);
  return {
    user: profile,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  };
}

export async function creditWpointsToUser(
  userId: string,
  amount: number
): Promise<number | null> {
  if (!userId || amount <= 0) return null;

  if (!isSupabaseAuthEnabled()) {
    const records = await readLocalWallets();
    const idx = records.findIndex((r) => r.id === userId);
    if (idx === -1) return null;
    records[idx].wpoints += amount;
    await writeLocalWallets(records);
    return records[idx].wpoints;
  }

  const supabase = getSupabaseAdminClient();
  const { data: existing } = await supabase
    .from("user_wallets")
    .select("wpoints")
    .eq("user_id", userId)
    .maybeSingle();

  const currentPoints = (existing as { wpoints?: number } | null)?.wpoints ?? 0;
  const nextPoints = currentPoints + amount;

  const { data, error } = await supabase
    .from("user_wallets")
    .upsert(
      {
        user_id: userId,
        wpoints: nextPoints,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select("wpoints")
    .maybeSingle();

  if (error || !data) return null;
  return (data as { wpoints: number }).wpoints;
}

export async function unlockPremiumWallpaperForUser(
  userId: string,
  wallpaperId: string,
  cost: number = WPOINT_PREMIUM_COST
): Promise<{
  user: UserProfile;
  alreadyUnlocked: boolean;
}> {
  if (!isSupabaseAuthEnabled()) {
    const records = await readLocalWallets();
    const idx = records.findIndex((r) => r.id === userId);
    if (idx === -1) {
      throw new Error("Please sign in first.");
    }
    const current = records[idx];
    if (current.unlockedWallpaperIds.includes(wallpaperId)) {
      return { user: localToProfile(current), alreadyUnlocked: true };
    }
    if (current.wpoints < cost) {
      throw new Error(
        `You need ${cost} Wpoints to unlock this wallpaper (current balance: ${current.wpoints} W).`
      );
    }
    current.wpoints -= cost;
    current.unlockedWallpaperIds = [
      ...current.unlockedWallpaperIds,
      wallpaperId,
    ];
    await writeLocalWallets(records);
    return { user: localToProfile(current), alreadyUnlocked: false };
  }

  const supabase = getSupabaseAdminClient();

  // Check current wallet first so we can give clear error messages
  const { data: existingRow, error: fetchErr } = await supabase
    .from("user_wallets")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) {
    throw new Error(
      "Wpoint wallet database table is not set up yet. Run migration_wpoints_premium.sql in Supabase."
    );
  }

  const wallet = (existingRow as WalletRow | null) ?? null;
  if (!wallet) {
    throw new Error(
      `You need ${cost} Wpoints to unlock this wallpaper (current balance: 0 W).`
    );
  }

  const currentUnlocked = Array.isArray(wallet.unlocked_wallpaper_ids)
    ? wallet.unlocked_wallpaper_ids
    : [];
  if (currentUnlocked.includes(wallpaperId)) {
    return { user: rowToProfile(wallet), alreadyUnlocked: true };
  }

  if ((wallet.wpoints ?? 0) < cost) {
    throw new Error(
      `You need ${cost} Wpoints to unlock this wallpaper (current balance: ${wallet.wpoints ?? 0} W).`
    );
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "spend_wpoints_unlock_wallpaper",
    { uid: userId, wp_id: wallpaperId, cost }
  );

  if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
    return {
      user: rowToProfile(rpcData[0] as WalletRow),
      alreadyUnlocked: false,
    };
  }

  // Fallback atomic-like conditional update
  const { data: updated, error: updErr } = await supabase
    .from("user_wallets")
    .update({
      wpoints: wallet.wpoints - cost,
      unlocked_wallpaper_ids: [...currentUnlocked, wallpaperId],
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .gte("wpoints", cost)
    .select("*")
    .single();

  if (updErr || !updated) {
    throw new Error("Could not complete unlock. Please try again.");
  }

  return {
    user: rowToProfile(updated as WalletRow),
    alreadyUnlocked: false,
  };
}
