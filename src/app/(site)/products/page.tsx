"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, GitCompareArrows, Search, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { ProductCard, type CardProduct } from "@/components/product-card";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  Pagination,
  Select,
  Table,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui";
import { money } from "@/lib/utils";

type Category = { id: number; name: string; slug: string; productCount?: number };
type ListResponse = { items: CardProduct[]; total: number; page: number; pages: number };

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "moq", label: "Lowest MOQ" },
  { value: "rating", label: "Highest rated" },
  { value: "popular", label: "Most ordered" },
  { value: "name", label: "Name A–Z" },
];

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [resultState, setResultState] = useState<{
    key: string;
    data: ListResponse | null;
    error: string | null;
  } | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const [filters, setFilters] = useState<{
    q: string | null;
    category: string | null;
    minPrice: string;
    maxPrice: string;
    maxMoq: string;
    minRating: string;
    inStock: boolean;
    sort: string;
    page: number;
  }>({
    q: null,
    category: null,
    minPrice: "",
    maxPrice: "",
    maxMoq: "",
    minRating: "",
    inStock: false,
    sort: "newest",
    page: 1,
  });
  const [compare, setCompare] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareData, setCompareData] = useState<Awaited<ReturnType<typeof fetchCompare>> | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);

  const activeQ = filters.q ?? searchParams.get("q") ?? "";
  const activeCategory = filters.category ?? searchParams.get("category") ?? "";

  useEffect(() => {
    let mounted = true;
    api<{ items: Category[] }>("/api/categories")
      .then((r) => {
        if (mounted) setCategories(r.items);
      })
      .catch(() => {
        if (mounted) setCategories([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const query = useMemo(
    () => ({
      ...filters,
      q: activeQ,
      category: activeCategory,
    }),
    [filters, activeQ, activeCategory]
  );

  const queryKey = useMemo(() => JSON.stringify(query), [query]);

  const reload = useCallback(async () => {
    try {
      const res = await api<ListResponse>("/api/products", {
        params: {
          q: query.q,
          category: query.category,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          maxMoq: query.maxMoq,
          minRating: query.minRating,
          inStock: query.inStock ? "true" : undefined,
          sort: query.sort,
          page: query.page,
          limit: 12,
        },
      });
      setResultState({ key: queryKey, data: res, error: null });
    } catch (e) {
      setResultState({
        key: queryKey,
        data: null,
        error: e instanceof Error ? e.message : "Failed to load products",
      });
    }
  }, [query, queryKey]);

  useEffect(() => {
    let mounted = true;
    const t = setTimeout(() => {
      api<ListResponse>("/api/products", {
        params: {
          q: query.q,
          category: query.category,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          maxMoq: query.maxMoq,
          minRating: query.minRating,
          inStock: query.inStock ? "true" : undefined,
          sort: query.sort,
          page: query.page,
          limit: 12,
        },
      })
        .then((res) => {
          if (mounted) setResultState({ key: queryKey, data: res, error: null });
        })
        .catch((e) => {
          if (mounted) {
            setResultState({
              key: queryKey,
              data: null,
              error: e instanceof Error ? e.message : "Failed to load products",
            });
          }
        });
    }, 220);
    return () => {
      mounted = false;
      clearTimeout(t);
    };
  }, [query, queryKey]);

  const loading = resultState?.key !== queryKey;
  const data = resultState?.key === queryKey ? resultState.data : null;
  const error = resultState?.key === queryKey ? resultState.error : null;

  function update(patch: Partial<typeof filters>) {
    setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
    const sp = new URLSearchParams(searchParams.toString());
    if (patch.q !== undefined) {
      if (patch.q) sp.set("q", patch.q);
      else sp.delete("q");
    }
    if (patch.category !== undefined) {
      if (patch.category) sp.set("category", patch.category);
      else sp.delete("category");
    }
    const next = sp.toString();
    router.replace(`/products${next ? `?${next}` : ""}`, { scroll: false });
  }

  function resetFilters() {
    setFilters({ q: "", category: "", minPrice: "", maxPrice: "", maxMoq: "", minRating: "", inStock: false, sort: "newest", page: 1 });
    router.replace("/products", { scroll: false });
  }

  function toggleCompare(id: number) {
    setCompare((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        toast.warning("Comparison limit", "You can compare up to four products at a time.");
        return prev;
      }
      return [...prev, id];
    });
  }

  async function openCompare() {
    setCompareOpen(true);
    setCompareLoading(true);
    try {
      setCompareData(await fetchCompare(compare));
    } catch (e) {
      toast.error("Compare failed", e instanceof Error ? e.message : undefined);
      setCompareOpen(false);
    } finally {
      setCompareLoading(false);
    }
  }

  async function fetchCompare(ids: number[]) {
    return api<{
      items: Array<{
        id: number;
        name: string;
        unit: string;
        moq: number;
        price: number;
        gstRate: number;
        stock: number;
        rating: number;
        ratingCount: number;
        sellerName: string;
        sellerCity: string;
        categoryName: string;
        verified: boolean;
        tiers: Array<{ minQty: number; price: number }>;
      }>;
      insights: {
        cheapest: { id: number; name: string; price: number };
        bestRated: { id: number; name: string; rating: number };
        lowestMoq: { id: number; name: string; moq: number };
      };
    }>(`/api/compare?ids=${ids.join(",")}`);
  }

  const activeFilterCount = [
    activeQ,
    activeCategory,
    filters.minPrice,
    filters.maxPrice,
    filters.maxMoq,
    filters.minRating,
    filters.inStock ? "stock" : "",
  ].filter(Boolean).length;

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs text-ivory-mute">
        <Link href="/" className="hover:text-emerald">Home</Link>
        <span aria-hidden="true">/</span>
        <span className="text-ivory-dim">Marketplace</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ivory">Wholesale marketplace</h1>
          <p className="mt-1 text-sm text-ivory-mute" aria-live="polite">
            {data ? `${data.total} approved products` : "Loading catalogue"} from verified manufacturers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {compare.length > 0 && (
            <Button variant="gold" size="sm" onClick={openCompare} icon={<GitCompareArrows className="h-4 w-4" aria-hidden="true" />}>
              Compare ({compare.length})
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={showFilters}
            aria-controls="marketplace-filters"
            onClick={() => setShowFilters((v) => !v)}
            icon={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
          >
            Filters {activeFilterCount > 0 && <Badge tone="emerald">{activeFilterCount}</Badge>}
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside id="marketplace-filters" aria-label="Marketplace filters" className={`${showFilters ? "block" : "hidden"} lg:block`}>
          <Card className="sticky top-24 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ivory">Refine results</h2>
              {activeFilterCount > 0 && (
                <button type="button" onClick={resetFilters} className="text-xs font-semibold text-gold hover:underline">
                  Clear all
                </button>
              )}
            </div>

            <div className="mt-4 space-y-4">
              <Field label="Keyword">
                <div className="relative">
                  <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
                  <Input
                    type="search"
                    aria-label="Filter by product, SKU, or supplier keyword"
                    value={activeQ}
                    onChange={(e) => update({ q: e.target.value })}
                    placeholder="Product, SKU, supplier"
                    className="pl-9"
                  />
                </div>
              </Field>

              <Field label="Category">
                <Select aria-label="Filter by category" value={activeCategory} onChange={(e) => update({ category: e.target.value })}>
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Min price">
                  <Input type="number" min={0} aria-label="Minimum price" value={filters.minPrice} onChange={(e) => update({ minPrice: e.target.value })} placeholder="0" />
                </Field>
                <Field label="Max price">
                  <Input type="number" min={0} aria-label="Maximum price" value={filters.maxPrice} onChange={(e) => update({ maxPrice: e.target.value })} placeholder="Any" />
                </Field>
              </div>

              <Field label="Maximum MOQ" hint="Only show products you can order in this quantity.">
                <Input type="number" min={1} aria-label="Maximum minimum order quantity" value={filters.maxMoq} onChange={(e) => update({ maxMoq: e.target.value })} placeholder="e.g. 100" />
              </Field>

              <Field label="Minimum supplier rating">
                <Select aria-label="Filter by minimum supplier rating" value={filters.minRating} onChange={(e) => update({ minRating: e.target.value })}>
                  <option value="">Any rating</option>
                  <option value="4">4★ & above</option>
                  <option value="3">3★ & above</option>
                  <option value="2">2★ & above</option>
                </Select>
              </Field>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-ivory-dim">
                <input
                  type="checkbox"
                  checked={filters.inStock}
                  onChange={(e) => update({ inStock: e.target.checked })}
                  className="h-4 w-4 rounded border-graphite-3 bg-charcoal accent-[#18A875]"
                />
                In stock only
              </label>

              <Field label="Sort by">
                <Select aria-label="Sort products" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>
        </aside>

        <section aria-label="Product search results" className="min-w-0">
          {loading && <Loading label="Searching the marketplace…" />}

          {!loading && error && (
            <EmptyState
              icon={<X className="h-8 w-8" aria-hidden="true" />}
              title="Could not load products"
              message={error}
              action={<Button onClick={reload}>Retry</Button>}
            />
          )}

          {!loading && !error && data && data.items.length === 0 && (
            <EmptyState
              icon={<Filter className="h-8 w-8" aria-hidden="true" />}
              title="No products match these filters"
              message="Try widening your price range, clearing the category filter or searching a different keyword."
              action={<Button variant="outline" onClick={resetFilters}>Clear filters</Button>}
            />
          )}

          {!loading && !error && data && data.items.length > 0 && (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    compareSelected={compare.includes(p.id)}
                    onToggleCompare={toggleCompare}
                  />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onPage={(p) => update({ page: p })} />
            </>
          )}
        </section>
      </div>

      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Supplier & price comparison"
        description="Side-by-side wholesale terms for the selected products."
        size="xl"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCompare([])}>
              Clear selection
            </Button>
            <Button onClick={() => setCompareOpen(false)}>Done</Button>
          </>
        }
      >
        {compareLoading ? (
          <Loading label="Building comparison…" />
        ) : compareData ? (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <Insight label="Cheapest unit price" value={`${compareData.insights.cheapest?.name ?? "—"} · ${money(compareData.insights.cheapest?.price ?? 0)}`} tone="emerald" />
              <Insight label="Best rated" value={`${compareData.insights.bestRated?.name ?? "—"} · ${compareData.insights.bestRated?.rating?.toFixed(1) ?? "0"}★`} tone="gold" />
              <Insight label="Lowest MOQ" value={`${compareData.insights.lowestMoq?.name ?? "—"} · ${compareData.insights.lowestMoq?.moq ?? 0}`} tone="neutral" />
            </div>
            <Table>
              <THead>
                <TR>
                  <TH>Attribute</TH>
                  {compareData.items.map((i) => (
                    <TH key={i.id}>
                      <Link href={`/products/${i.id}`} className="text-emerald hover:underline">
                        {i.name}
                      </Link>
                    </TH>
                  ))}
                </TR>
              </THead>
              <tbody>
                <TR>
                  <TD className="font-semibold text-ivory">Supplier</TD>
                  {compareData.items.map((i) => (
                    <TD key={i.id}>
                      {i.sellerName}
                      {i.verified && <Badge tone="emerald" className="ml-1">Verified</Badge>}
                    </TD>
                  ))}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">Location</TD>
                  {compareData.items.map((i) => <TD key={i.id}>{i.sellerCity}</TD>)}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">Category</TD>
                  {compareData.items.map((i) => <TD key={i.id}>{i.categoryName}</TD>)}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">Base price</TD>
                  {compareData.items.map((i) => <TD key={i.id} className="font-semibold text-emerald">{money(i.price)}</TD>)}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">MOQ</TD>
                  {compareData.items.map((i) => <TD key={i.id}>{i.moq} {i.unit}</TD>)}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">GST rate</TD>
                  {compareData.items.map((i) => <TD key={i.id}>{i.gstRate}%</TD>)}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">Bulk slabs</TD>
                  {compareData.items.map((i) => (
                    <TD key={i.id}>
                      {i.tiers.length ? (
                        <ul className="space-y-0.5 text-xs">
                          {i.tiers.map((t) => (
                            <li key={t.minQty}>
                              {t.minQty}+ → <span className="font-semibold text-gold">{money(t.price)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-xs text-ivory-mute">No slabs configured</span>
                      )}
                    </TD>
                  ))}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">Stock</TD>
                  {compareData.items.map((i) => <TD key={i.id}>{i.stock.toLocaleString("en-IN")}</TD>)}
                </TR>
                <TR>
                  <TD className="font-semibold text-ivory">Rating</TD>
                  {compareData.items.map((i) => (
                    <TD key={i.id}>
                      {i.rating ? `${i.rating.toFixed(1)}★ (${i.ratingCount})` : "Not rated"}
                    </TD>
                  ))}
                </TR>
              </tbody>
            </Table>
          </>
        ) : null}
      </Modal>
    </main>
  );
}

function Insight({ label, value, tone }: { label: string; value: string; tone: "emerald" | "gold" | "neutral" }) {
  const tones = {
    emerald: "border-emerald/30 bg-emerald/10",
    gold: "border-gold/30 bg-gold/10",
    neutral: "border-graphite-3 bg-graphite-2",
  };
  return (
    <div className={`rounded-xl border p-3 ${tones[tone]}`}>
      <p className="text-[11px] font-semibold tracking-wider text-ivory-mute uppercase">{label}</p>
      <p className="mt-1 line-clamp-2 text-sm font-semibold text-ivory">{value}</p>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1400px] px-4 py-8 lg:px-8">
          <Loading label="Searching the marketplace…" />
        </main>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
