"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError("Invalid administrator credentials.");
        return;
      }

      // Verify server-side admin_users allowlist before entering /admin
      const checkRes = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!checkRes.ok) {
        await supabase.auth.signOut();
        setError("This account is not authorised for administrator access.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Unable to complete sign-in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-void px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(84,221,252,0.10),transparent_65%)]"
      />
      <div className="relative w-full max-w-md rounded-2xl border border-glass-border-strong bg-navy-surface p-7 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-star-gold/15 text-star-gold">
            <LockKeyhole className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-cyan-live">
              My 2027 · Private Access
            </p>
            <h1 className="font-display text-2xl text-ink">
              Administrator Sign In
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="min-h-[48px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-4 text-sm text-ink placeholder:text-ink-subtle/60 focus:border-star-gold focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="min-h-[48px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-4 text-sm text-ink placeholder:text-ink-subtle/60 focus:border-star-gold focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger-bg/40 p-3 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] w-full rounded-xl bg-star-gold px-5 text-sm font-semibold text-[#2A1700] transition-colors hover:bg-star-light disabled:opacity-40"
          >
            {loading ? "Signing In..." : "Sign In to Dashboard"}
          </button>
        </form>

        <div className="mt-6 flex items-center gap-2 border-t border-glass-border pt-4 text-xs text-ink-subtle">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-verify" />
          <span>
            Authorised administrators only. Public registration is disabled.
          </span>
        </div>
      </div>
    </div>
  );
}
