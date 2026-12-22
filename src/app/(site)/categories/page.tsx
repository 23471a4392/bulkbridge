"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Package } from "lucide-react";
import { api } from "@/lib/client-api";
import { Card, EmptyState, Loading } from "@/components/ui";

type Category = { id: number; name: string; slug: string; description: string | null; icon: string | null; productCount: number };

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ items: Category[] }>("/api/categories")
      .then((r) => setItems(r.items))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load categories"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold text-ivory">Wholesale categories</h1>
      <p className="mt-2 max-w-2xl text-sm text-ivory-dim">
        Categories are managed by platform administrators. Each one groups verified supplier
        listings so buyers can filter the marketplace precisely.
      </p>

      {loading && <Loading label="Loading categories…" />}
      {error && <EmptyState title="Could not load categories" message={error} />}

      {!loading && !error && items.length === 0 && (
        <div className="mt-8">
          <EmptyState
            icon={<Package aria-hidden="true" className="h-8 w-8" />}
            title="No categories published yet"
            message="Check back soon or browse all live marketplace listings."
          />
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <Card key={c.id} hover className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald/12 text-emerald">
                  <Package aria-hidden="true" className="h-5 w-5" />
                </span>
                <span className="rounded-full border border-graphite-3 px-2.5 py-1 text-[11px] font-semibold text-gold">
                  {c.productCount} {c.productCount === 1 ? "product" : "products"}
                </span>
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-ivory">{c.name}</h2>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-ivory-mute">{c.description}</p>
              <Link
                href={`/products?category=${c.id}`}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald hover:underline"
              >
                Browse category <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
