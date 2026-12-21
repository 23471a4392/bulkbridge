"use client";

import Link from "next/link";
import { useState } from "react";
import { KeyRound, Mail } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { Button, Card, Field, Input } from "@/components/ui";

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ resetUrl: string; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(cleanedEmail)) {
      setError("Enter a valid email address");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api<{ resetUrl?: string; message?: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: { email: cleanedEmail },
      });
      setResult({ resetUrl: res.resetUrl ?? "/reset-password", message: res.message ?? "" });
      toast.success("Reset link generated", res.message);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed";
      setError(message);
      toast.error("Request failed", message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid-noise flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-14">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-gold/15 text-gold">
          <KeyRound aria-hidden="true" className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold text-ivory">Reset your password</h1>
        <p className="mt-2 text-sm text-ivory-dim">
          Enter the email address registered with your BULKBRIDGE account. We will generate a
          single-use reset token valid for one hour.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email address" required error={error ?? undefined}>
            <div className="relative">
              <Mail aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
              <Input
                className="pl-9"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
            </div>
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Generate reset link
          </Button>
        </form>

        {result?.resetUrl && result.resetUrl !== "/reset-password" && (
          <div className="mt-5 rounded-xl border border-emerald/40 bg-emerald/10 p-4">
            <p className="text-xs font-semibold tracking-wider text-emerald uppercase">Development mode</p>
            <p className="mt-1 text-xs text-ivory-dim">
              No email provider is configured in this environment, so the reset link is shown here:
            </p>
            <Link href={result.resetUrl} className="mt-2 block break-all text-sm font-semibold text-gold hover:underline">
              {result.resetUrl}
            </Link>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-ivory-mute">
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-emerald hover:underline">
            Back to sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}
