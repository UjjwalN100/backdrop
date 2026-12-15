"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Mail, ShieldCheck, X } from "lucide-react";
import type { UserProfile } from "@backdrop/shared";
import { WPOINT_FEATURE_REWARD, WPOINT_PREMIUM_COST } from "@backdrop/shared";
import { WpointBadge } from "./WpointBadge";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
  nextPath?: string;
}

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  nextPath = "/",
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint =
        mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(mode === "signup" ? { displayName: displayName.trim() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Unable to authenticate.");
        return;
      }
      onAuthenticated(data.user);
      onClose();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            key="auth-dialog"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className="liquid-glass relative w-full max-w-md rounded-[28px] p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="liquid-pill absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-700 dark:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 flex items-center gap-2.5">
              <WpointBadge size="md" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {mode === "login" ? "Sign in to Wallry" : "Create Wallry Account"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Earn +{WPOINT_FEATURE_REWARD} Wpoints when featured • Unlock Premium at{" "}
                  {WPOINT_PREMIUM_COST} W
                </p>
              </div>
            </div>

            {/* Continue with Google */}
            <a
              href={`/api/auth/google?next=${encodeURIComponent(nextPath)}`}
              className="liquid-pill mb-4 flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:scale-[1.01] dark:text-white"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10 10 0 0 0 12 22Z"
                />
                <path
                  fill="#4A90E2"
                  d="M6.3 13.76A5.99 5.99 0 0 1 5.98 12c0-.61.11-1.2.32-1.76V7.6H2.89A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.4l3.23-2.64Z"
                />
                <path
                  fill="#FBBC05"
                  d="M12 6.04c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.99 14.74 2 12 2A10 10 0 0 0 2.89 7.6l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2Z"
                />
              </svg>
              Continue with Google
            </a>

            <div className="mb-4 flex items-center gap-3 text-[11px] font-medium text-slate-400">
              <div className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
            </div>

            <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-full bg-slate-900/5 p-1 dark:bg-white/5">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-full py-1.5 text-xs font-semibold transition ${
                  mode === "login"
                    ? "liquid-pill-active"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`rounded-full py-1.5 text-xs font-semibold transition ${
                  mode === "signup"
                    ? "liquid-pill-active"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "signup" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Creator Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Ujjwal"
                    className="liquid-glass-subtle w-full rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="liquid-glass-subtle w-full rounded-2xl py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="liquid-glass-subtle w-full rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-slate-400 dark:focus:border-white/40"
                />
              </div>

              {error && (
                <p className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-500">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "login" ? "Sign In" : "Create Account & Start"}
              </button>
            </form>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Powered by Supabase Auth
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
