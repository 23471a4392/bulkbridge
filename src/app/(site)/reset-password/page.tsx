"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { Button, Card, Field, Input } from "@/components/ui";

export default function ResetPasswordPage() {
  const router = useRouter();
  const toast = useToast();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("token");
    if (t) setToken(t);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (token.trim().length < 4) next.token = "Reset token is required";
    if (password.length < 8) next.password = "Minimum 8 characters";
    if (password !== confirm) next.confirm = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await api("/api/auth/reset-password", { method: "POST", body: { token: token.trim(), password } });
      setDone(true);
      toast.success("Password updated", "You can now sign in with your new password.");
      setTimeout(() => router.push("/login"), 1600);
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
          <LockKeyhole className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold text-ivory">Choose a new password</h1>
        <p className="mt-2 text-sm text-ivory-dim">
          Tokens expire after one hour and can only be used once.
        </p>

        {done ? (
          <div className="mt-6 rounded-xl border border-emerald/40 bg-emerald/10 p-4 text-sm text-emerald">
            Password updated. Redirecting you to the sign-in page…
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Reset token" required error={errors.token}>
              <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="RST-XXXXXXXX" />
            </Field>
            <Field label="New password" required error={errors.password}>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Field label="Confirm new password" required error={errors.confirm}>
              <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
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
