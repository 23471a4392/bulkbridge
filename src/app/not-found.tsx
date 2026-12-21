import Link from "next/link";
import { Compass } from "lucide-react";
import { Card } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid-noise flex min-h-screen items-center justify-center px-4 py-16">
      <Card className="w-full max-w-lg p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald/15 text-emerald">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-4 font-display text-xs font-bold tracking-widest text-gold uppercase">
          404 · Page not found
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-ivory">
          We couldn&apos;t find that route
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ivory-dim">
          The product, supplier, or order link may have moved or been archived.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/products"
            className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal transition hover:bg-emerald-dark hover:text-ivory"
          >
            Browse products
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg border border-graphite-3 px-4 text-sm font-semibold text-ivory-dim transition hover:border-emerald hover:text-emerald"
          >
            Home
          </Link>
        </div>
      </Card>
    </main>
  );
}
