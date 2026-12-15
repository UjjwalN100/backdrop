"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const completeSignIn = async () => {
      const searchParams = new URLSearchParams(window.location.search);
      const nextParam = searchParams.get("next");
      const safeNext =
        nextParam && nextParam.startsWith("/") ? nextParam : "/";

      const queryError =
        searchParams.get("error_description") || searchParams.get("error");
      if (queryError) {
        setError(queryError);
        return;
      }

      const hash = window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hash);
      const hashError =
        hashParams.get("error_description") || hashParams.get("error");
      if (hashError) {
        setError(hashError);
        return;
      }

      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token") || undefined;

      if (!accessToken) {
        setError(
          "No sign-in token received. Make sure Google provider & this redirect URL are enabled in Supabase Auth."
        );
        return;
      }

      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken, refreshToken }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Could not verify your Google session.");
        return;
      }

      router.replace(safeNext);
      router.refresh();
    };

    void completeSignIn();
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="liquid-glass max-w-md rounded-[28px] p-8 text-center">
        {error ? (
          <div className="space-y-4">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Sign-in could not be completed
            </h1>
            <p className="text-sm text-rose-500">{error}</p>
            <Link
              href="/"
              className="liquid-btn-primary inline-flex rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              Return to Wallry
            </Link>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-slate-700 dark:text-white" />
            <p className="text-sm font-semibold text-slate-800 dark:text-white">
              Completing Google sign-in...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
