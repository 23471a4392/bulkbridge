"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { GitCompareArrows } from "lucide-react";
import { api } from "@/lib/client-api";
import { Badge, Card, EmptyState, Loading, Table, TD, TH, THead, TR } from "@/components/ui";
import { money } from "@/lib/utils";

type CompareItem = {
  id: number;
  name: string;
  unit: string;
  moq: number;
  price: number;
  gstRate: number;
  stock: number;
  rating: number;
  ratingCount: number;
  unitsSold: number;
  sellerName: string;
  sellerId: number | null;
  sellerCity: string;
  verified: boolean;
  categoryName: string;
  imageUrl: string | null;
  tiers: Array<{ minQty: number; price: number }>;
};

function CompareContent() {
  const searchParams = useSearchParams();
  const rawIds = searchParams.get("ids") ?? "";
  const ids = useMemo(() => {
    const parsed = rawIds
      .split(",")
      .map((v) => Number(v.trim()))
      .filter((v) => Number.isInteger(v) && v > 0);
    return Array.from(new Set(parsed)).slice(0, 4);
  }, [rawIds]);
  const idsKey = ids.join(",");

  const [state, setState] = useState<{
    key: string;
    items: CompareItem[];
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (ids.length < 2) return;
    let active = true;
    api<{ items: CompareItem[] }>(`/api/compare?ids=${idsKey}`)
      .then((r) => {
        if (active) setState({ key: idsKey, items: r.items, error: null });
      })
      .catch((e) => {
        if (active) {
          setState({
            key: idsKey,
            items: [],
            error: e instanceof Error ? e.message : "Comparison failed",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [ids.length, idsKey]);

  const loading = ids.length >= 2 && state?.key !== idsKey;
  const items = ids.length >= 2 && state?.key === idsKey ? state.items : [];
  const error = ids.length >= 2 && state?.key === idsKey ? state.error : null;

  const rows: Array<{ label: string; render: (i: CompareItem) => React.ReactNode }> = [
    { label: "Supplier", render: (i) => (<span>{i.sellerName} {i.verified && <Badge tone="emerald">Verified</Badge>}</span>) },
    { label: "Dispatch location", render: (i) => i.sellerCity },
    { label: "Category", render: (i) => i.categoryName },
    { label: "Base unit price", render: (i) => <span className="font-semibold text-emerald">{money(i.price)}</span> },
    { label: "MOQ", render: (i) => `${i.moq} ${i.unit}` },
    { label: "GST rate", render: (i) => `${i.gstRate}%` },
    { label: "Bulk slabs", render: (i) => (i.tiers.length ? (
      <ul className="space-y-0.5 text-xs">{i.tiers.map((t) => <li key={t.minQty}>{t.minQty}+ → <span className="font-semibold text-gold">{money(t.price)}</span></li>)}</ul>
    ) : <span className="text-xs text-ivory-mute">None</span>) },
    { label: "Available stock", render: (i) => i.stock.toLocaleString("en-IN") },
    { label: "Buyer rating", render: (i) => (i.rating ? `${i.rating.toFixed(1)}★ (${i.ratingCount})` : "Not rated") },
    { label: "Units sold", render: (i) => i.unitsSold.toLocaleString("en-IN") },
    { label: "Landed cost @ MOQ", render: (i) => money(i.price * i.moq * (1 + i.gstRate / 100)) },
  ];

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold text-ivory">Compare suppliers</h1>
      <p className="mt-2 text-sm text-ivory-dim">
        Pick two to four products from the marketplace to see price, MOQ, GST and fulfilment data
        side by side.
      </p>

      {loading && <Loading label="Building comparison…" />}
      {!loading && error && <EmptyState title="Comparison failed" message={error} />}
      {!loading && !error && ids.length < 2 && (
        <EmptyState
          icon={<GitCompareArrows className="h-8 w-8" />}
          title="Nothing selected yet"
          message="Use the compare icon on product cards in the marketplace, then return here to see the side-by-side analysis."
          action={<Link href="/products" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal hover:bg-emerald-dark hover:text-ivory">Browse products</Link>}
        />
      )}

      {!loading && !error && items.length > 0 && (
        <Card className="mt-6 overflow-hidden p-0">
          <Table className="rounded-none border-0">
            <THead>
              <TR>
                <TH className="w-52">Attribute</TH>
                {items.map((i) => (
                  <TH key={i.id}>
                    <Link href={`/products/${i.id}`} className="text-emerald hover:underline">{i.name}</Link>
                  </TH>
                ))}
              </TR>
            </THead>
            <tbody>
              {rows.map((r) => (
                <TR key={r.label}>
                  <TD className="font-semibold text-ivory">{r.label}</TD>
                  {items.map((i) => <TD key={i.id}>{r.render(i)}</TD>)}
                </TR>
              ))}
              <TR>
                <TD className="font-semibold text-ivory">Action</TD>
                {items.map((i) => (
                  <TD key={i.id}>
                    <Link href={`/products/${i.id}`} className="inline-flex h-8 items-center rounded-lg border border-graphite-3 px-3 text-xs font-semibold text-ivory-dim transition hover:border-emerald hover:text-emerald">
                      Open product
                    </Link>
                  </TD>
                ))}
              </TR>
            </tbody>
          </Table>
        </Card>
      )}
    </main>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
          <Loading label="Building comparison…" />
        </main>
      }
    >
      <CompareContent />
    </Suspense>
  );
}
