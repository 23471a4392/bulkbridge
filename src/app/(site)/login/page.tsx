"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Lock, LogIn, Mail, ShieldCheck } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { setSessionUser, useSession } from "@/lib/session-store";
import type { PublicUser } from "@/lib/auth";
import { Button, Card, Field, Input } from "@/components/ui";

const DEMO = [
  { label: "Administrator", email: "admin@bulkbridge.io", password: "Admin@123", tone: "text-gold" },
  { label: "Manufacturer", email: "sales@nextron.in", password: "Mfg@12345", tone: "text-emerald" },
  { label: "Wholesaler", email: "buyer@primedist.in", password: "Whl@12345", tone: "text-ivory" },
  { label: "Retailer", email: "owner@kiranaking.in", password: "Ret@12345", tone: "text-ivory" },
];

export function safeNextPath(next?: string | null) {
  if (!next) return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  return trimmed;
}

export function homeForRole(role: string, next?: string | null) {
  const safeNext = safeNextPath(next);
  if (safeNext) return safeNext;
  if (role === "admin") return "/admin";
  if (role === "manufacturer") return "/dashboard";
  return "/dashboard";
}

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();
  const { refresh } = useSession();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const local: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) local.email = "Enter a valid email address";
    if (form.password.length < 1) local.password = "Password is required";
    if (Object.keys(local).length) {
      setFieldErrors(local);
      return;
    }
    setLoading(true);
    try {
      const nextParam =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null;
      const res = await api<{ user: PublicUser }>("/api/auth/login", { method: "POST", body: form });
      setSessionUser(res.user);
      await refresh();
      toast.success(`Welcome back, ${res.user.name.split(" ")[0]}`, `Signed in as ${res.user.role}.`);
      router.push(homeForRole(res.user.role, nextParam));
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign in failed";
      setError(message);
      toast.error("Sign in failed", message);
    } finally {
      setLoading(false);
    }
  }

  function fill(email: string, password: string) {
    setForm({ email, password });
    setError(null);
  }

  return (
    <main className="grid-noise flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-14">
      <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-[1fr_1.05fr]">
        <div className="hidden flex-col justify-center lg:flex">
          <h1 className="font-display text-4xl font-extrabold leading-tight text-ivory">
            Sign in to your <span className="text-emerald">wholesale</span> workspace.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ivory-dim">
            Manage catalogue and incoming orders as a manufacturer, or source, negotiate and track
            purchases as a wholesaler or retailer. Administrators get the full platform console.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-ivory-dim">
            {[
              "JWT session cookies with bcrypt-hashed passwords",
              "Role-based route and API authorisation",
              "Business verification before publishing listings",
              "GST invoices, shipping tracking and support tickets",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <Card className="p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald/15 text-emerald">
              <LogIn className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-ivory">Account sign in</h2>
              <p className="text-xs text-ivory-mute">Use your registered business email.</p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Email address" required error={fieldErrors.email}>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
                <Input
                  type="email"
                  autoComplete="email"
                  className="pl-9"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@company.com"
                />
              </div>
            </Field>

            <Field label="Password" required error={fieldErrors.password}>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
                <Input
                  type="password"
                  autoComplete="current-password"
                  className="pl-9"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
            </Field>

            {error && (
              <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between text-xs">
              <Link href="/forgot-password" className="font-semibold text-gold hover:underline">
                Forgot password?
              </Link>
              <Link href="/register" className="font-semibold text-emerald hover:underline">
                Create an account
              </Link>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={loading} icon={<ArrowRight className="h-4 w-4" />}>
              Sign in
            </Button>
          </form>

          <div className="mt-6 border-t border-graphite-3 pt-5">
            <p className="text-[11px] font-semibold tracking-widest text-ivory-mute uppercase">Demo credentials</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => fill(d.email, d.password)}
                  className="rounded-lg border border-graphite-3 bg-charcoal/50 p-3 text-left transition hover:border-emerald/50"
                >
                  <p className={`text-xs font-bold ${d.tone}`}>{d.label}</p>
                  <p className="mt-0.5 truncate text-[11px] text-ivory-mute">{d.email}</p>
                  <p className="truncate text-[11px] text-ivory-mute">{d.password}</p>
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ivory-mute">
              Click a card to autofill the form, then press Sign in. All accounts are seeded in the
              PostgreSQL database and persist across restarts.
            </p>
          </div>
        </Card>
      </div>
    </main>
  );
}
