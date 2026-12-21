"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, Card } from "@/components/ui";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error.message, error.digest ?? "");
  }, [error]);

  return (
    <main className="grid-noise flex min-h-screen items-center justify-center px-4 py-16">
      <Card className="w-full max-w-lg p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger/15 text-danger">
          <AlertTriangle className="h-7 w-7" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-ivory">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ivory-dim">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        {error.digest && (
          <p className="mt-2 text-xs text-ivory-mute">Reference: {error.digest}</p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={reset} icon={<RefreshCw className="h-4 w-4" />}>
            Try again
          </Button>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg border border-graphite-3 px-4 text-sm font-semibold text-ivory-dim transition hover:border-emerald hover:text-emerald"
          >
            Back to marketplace
          </Link>
        </div>
      </Card>
    </main>
  );
}
