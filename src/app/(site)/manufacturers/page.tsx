"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BadgeCheck, Building2, MapPin, Search, Star } from "lucide-react";
import { api } from "@/lib/client-api";
import { displayEntityName, getInitials } from "@/lib/user-display";
import { Badge, Button, Card, EmptyState, Input, Loading, Select } from "@/components/ui";
import { money } from "@/lib/utils";

type Supplier = {
  id: number;
  name: string;
  businessName: string | null;
  bio: string | null;
  city: string | null;
  state: string | null;
  productCount: number;
  minPrice: number;
  rating: number;
  reviewCount: number;
  orderCount: number;
  fulfilmentRate: number;
  revenue: number;
  memberSince: string;
  verificationStatus: string;
};

function ManufacturersContent() {
  const searchParams = useSearchParams();
  const [resultState, setResultState] = useState<{
    key: string;
    items: Supplier[];
    error: string | null;
  } | null>(null);
  const [qOverride, setQOverride] = useState<string | null>(null);
  const [state, setState] = useState("");
  const [verified, setVerified] = useState("true");
  const [refreshTick, setRefreshTick] = useState(0);

  const q = qOverride ?? searchParams.get("q") ?? "";
  const fetchKey = `${q}:${state}:${verified}:${refreshTick}`;

  useEffect(() => {
    let mounted = true;
    const t = setTimeout(() => {
      api<{ items: Supplier[] }>("/api/suppliers", { params: { q, state, verified } })
        .then((r) => {
          if (mounted) setResultState({ key: fetchKey, items: r.items, error: null });
        })
        .catch((e) => {
          if (mounted) {
            setResultState({
              key: fetchKey,
              items: [],
              error: e instanceof Error ? e.message : "Failed to load suppliers",
            });
          }
        });
    }, 200);
    return () => {
      mounted = false;
      clearTimeout(t);
    };
  }, [fetchKey, q, state, verified]);

  const loading = resultState?.key !== fetchKey;
  const items = resultState?.key === fetchKey ? resultState.items : [];
  const error = resultState?.key === fetchKey ? resultState.error : null;

  const states = Array.from(new Set(items.map((i) => i.state).filter(Boolean) as string[])).sort();

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold text-ivory">Verified manufacturers</h1>
      <p className="mt-2 max-w-2xl text-sm text-ivory-dim">
        Compare suppliers on catalogue depth, fulfilment rate and buyer ratings before you commit
        to a bulk purchase.
      </p>

      <Card className="mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_12rem_12rem]">
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
          <Input
            type="search"
            aria-label="Search suppliers by business, city, or capability"
            className="pl-9"
            value={q}
            onChange={(e) => setQOverride(e.target.value)}
            placeholder="Search by business, city or capability"
          />
        </div>
        <Select aria-label="Filter suppliers by state" value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">All states</option>
          {states.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Select aria-label="Filter suppliers by verification status" value={verified} onChange={(e) => setVerified(e.target.value)}>
          <option value="true">Verified only</option>
          <option value="false">Include pending</option>
        </Select>
      </Card>

      {loading && <Loading label="Loading suppliers…" />}
      {error && (
        <EmptyState
          title="Could not load suppliers"
          message={error}
          action={<Button size="sm" onClick={() => setRefreshTick((t) => t + 1)}>Retry</Button>}
        />
      )}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No suppliers match your search"
          message="Try a different keyword or clear the state filter."
          action={
            (q || state || verified !== "true") ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQOverride("");
                  setState("");
                  setVerified("true");
                }}
              >
                Reset filters
              </Button>
            ) : undefined
          }
        />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((s) => {
            const label = displayEntityName(s);
            const location = [s.city, s.state].filter(Boolean).join(", ") || "Location unlisted";
            return (
            <Link key={s.id} href={`/manufacturers/${s.id}`}>
              <Card hover className="h-full p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald/15 font-display text-sm font-bold text-emerald">
                    {getInitials(label)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold text-ivory">{label}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ivory-mute">
                      <MapPin aria-hidden="true" className="h-3 w-3" /> {location}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Badge tone={s.verificationStatus === "verified" ? "emerald" : "warn"}>
                        {s.verificationStatus === "verified" ? <BadgeCheck aria-hidden="true" className="h-3 w-3" /> : null}
                        {s.verificationStatus}
                      </Badge>
                      <span className="flex items-center gap-1 text-xs text-gold">
                        <Star aria-hidden="true" className="h-3 w-3 fill-gold" /> {s.rating ? s.rating.toFixed(1) : "—"} ({s.reviewCount})
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-ivory-dim">{s.bio}</p>

                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-graphite-3 pt-3 text-center">
                  <div>
                    <dt className="text-[10px] tracking-wider text-ivory-mute uppercase">Products</dt>
                    <dd className="font-display text-sm font-bold text-ivory">{s.productCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-wider text-ivory-mute uppercase">Fulfilment</dt>
                    <dd className="font-display text-sm font-bold text-emerald">{s.fulfilmentRate}%</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-wider text-ivory-mute uppercase">From</dt>
                    <dd className="font-display text-sm font-bold text-gold">{s.minPrice ? money(s.minPrice) : "—"}</dd>
                  </div>
                </dl>

                <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald">
                  <Building2 aria-hidden="true" className="h-3.5 w-3.5" /> View catalogue
                </p>
              </Card>
            </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default function ManufacturersPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
          <Loading label="Loading suppliers…" />
        </main>
      }
    >
      <ManufacturersContent />
    </Suspense>
  );
}
