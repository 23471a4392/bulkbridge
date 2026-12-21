"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { Button, Card, Field, Input } from "@/components/ui";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const [tokenOverride, setTokenOverride] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const token = tokenOverride ?? searchParams.get("token") ?? "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (token.trim().length < 4) next.token = "Reset token is required";
    if (password.length < 8) next.password = "Minimum 8 characters";
    else if (!/[A-Z]/.test(password) || !/[0-9]/.test(password))
      next.password = "Include at least one capital letter and one number";
    if (password !== confirm) next.confirm = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await api("/api/auth/reset-password", { method: "POST", body: { token: token.trim(), password } });
      setDone(true);
      toast.success("Password updated", "You can now sign in with your new password.");
      redirectTimerRef.current = setTimeout(() => router.push("/login"), 1600);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Reset failed";
      setErrors({ token: message });
      toast.error("Reset failed", message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid-noise flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-14">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald/15 text-emerald">
          <LockKeyhole aria-hidden="true" className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold text-ivory">Choose a new password</h1>
        <p className="mt-2 text-sm text-ivory-dim">
          Tokens expire after one hour and can only be used once.
        </p>

        {done ? (
          <div role="status" className="mt-6 rounded-xl border border-emerald/40 bg-emerald/10 p-4 text-sm text-emerald">
            Password updated. Redirecting you to the sign-in page…
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Reset token" required error={errors.token}>
              <Input
                autoComplete="one-time-code"
                value={token}
                onChange={(e) => {
                  setTokenOverride(e.target.value);
                  if (errors.token) setErrors((prev) => ({ ...prev, token: "" }));
                }}
                placeholder="RST-XXXXXXXX"
              />
            </Field>
            <Field label="New password" required error={errors.password} hint="Minimum 8 characters, one capital letter and one number.">
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: "" }));
                }}
              />
            </Field>
            <Field label="Confirm new password" required error={errors.confirm}>
              <Input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  if (errors.confirm) setErrors((prev) => ({ ...prev, confirm: "" }));
                }}
              />
            </Field>
            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Update password
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-ivory-mute">
          <Link href="/login" className="font-semibold text-emerald hover:underline">
            Back to sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="grid-noise flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-14">
          <Card className="w-full max-w-lg p-6 text-sm text-ivory-dim sm:p-8">
            Loading reset form…
          </Card>
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
