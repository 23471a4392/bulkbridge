"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Handshake,
  Heart,
  MessageSquareQuote,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Truck,
  X,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import { ProductCard } from "@/components/product-card";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  Select,
  Stars,
  Textarea,
  Thumb,
} from "@/components/ui";
import { formatDate, money, round2 } from "@/lib/utils";

type Detail = {
  product: {
    id: number;
    name: string;
    sku: string | null;
    description: string | null;
    imageUrl: string | null;
    unit: string;
    moq: number;
    price: number;
    mrp: number | null;
    gstRate: number;
    stock: number;
    lowStockThreshold: number;
    status: string;
    ratingAvg: number;
    ratingCount: number;
    unitsSold: number;
    createdAt: string;
    moderationNote: string | null;
  };
  seller: {
    id: number;
    name: string;
    businessName: string | null;
    bio: string | null;
    city: string | null;
    state: string | null;
    gstin: string | null;
    phone: string | null;
    website: string | null;
    verificationStatus: string;
    productCount: number;
    avgRating: number;
  } | null;
  category: { id: number; name: string } | null;
  tiers: Array<{ id: number; minQty: number; price: number }>;
  reviews: Array<{ id: number; rating: number; title: string | null; comment: string | null; createdAt: string; author: { name: string; businessName: string | null } | null }>;
  related: Array<{ id: number; name: string; sku: string | null; imageUrl: string | null; unit: string; moq: number; price: number; gstRate: number; stock: number; ratingAvg: number; ratingCount: number }>;
};

export function ProductDetail({ productId }: { productId: number }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();
  const [detailState, setDetailState] = useState<{
    id: number;
    data: Detail | null;
    error: string | null;
  } | null>(null);
  const [qtyOverride, setQtyOverride] = useState<{ id: number; qty: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const reload = useCallback(async () => {
    try {
      const res = await api<Detail>(`/api/products/${productId}`);
      setDetailState({ id: productId, data: res, error: null });
    } catch (e) {
      setDetailState({
        id: productId,
        data: null,
        error: e instanceof Error ? e.message : "Product unavailable",
      });
    }
  }, [productId]);

  useEffect(() => {
    let mounted = true;
    api<Detail>(`/api/products/${productId}`)
      .then((res) => {
        if (mounted) setDetailState({ id: productId, data: res, error: null });
      })
      .catch((e) => {
        if (mounted) {
          setDetailState({
            id: productId,
            data: null,
            error: e instanceof Error ? e.message : "Product unavailable",
          });
        }
      });
    return () => {
      mounted = false;
    };
  }, [productId]);

  const loading = detailState?.id !== productId;
  const data = detailState?.id === productId ? detailState.data : null;
  const error = detailState?.id === productId ? detailState.error : null;
  const qty =
    qtyOverride?.id === productId
      ? qtyOverride.qty
      : (data?.product.moq ?? 1);
  const setQty = (next: number | ((current: number) => number)) => {
    setQtyOverride((prev) => {
      const current = prev?.id === productId ? prev.qty : (data?.product.moq ?? 1);
      return { id: productId, qty: typeof next === "function" ? next(current) : next };
    });
  };

  useEffect(() => {
    if (!user || !data) return;
    api<{ items: Array<{ product: { id: number } }> }>("/api/wishlist")
      .then((r) => setWishlisted(r.items.some((i) => i.product.id === data.product.id)))
      .catch(() => undefined);
  }, [user, data]);

  const unitPrice = useMemo(() => {
    if (!data) return 0;
    let price = data.product.price;
    for (const t of data.tiers) if (qty >= t.minQty && t.price > 0) price = t.price;
    return round2(price);
  }, [data, qty]);

  const totals = useMemo(() => {
    const taxable = round2(unitPrice * qty);
    const gst = round2((taxable * (data?.product.gstRate ?? 0)) / 100);
    const shipping = taxable >= 250000 ? 0 : round2(450 + Math.min(qty, 500) * 1.5);
    return { taxable, gst, shipping, grand: round2(taxable + gst + shipping) };
  }, [unitPrice, qty, data]);

  if (loading) return <div className="mx-auto max-w-[1400px] px-4 py-16 lg:px-8"><Loading label="Loading product…" /></div>;
  if (error || !data)
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState icon={<X className="h-8 w-8" />} title="Product unavailable" message={error ?? undefined} action={<LinkButtonBack />} />
      </main>
    );

  const { product, seller, tiers, reviews, related } = data;
  const isOwner = user?.id === seller?.id;
  const canBuy = user && (user.role === "retailer" || user.role === "wholesaler") && !isOwner;
  const nextTier = tiers.find((t) => t.minQty > qty);

  async function addToCart(thenCheckout = false) {
    if (!user) {
      toast.info("Sign in required", "Please sign in as a wholesaler or retailer.");
      router.push(`/login?next=/products/${productId}`);
      return;
    }
    if (!canBuy) {
      toast.warning("Not available", "Supplier accounts cannot purchase from the marketplace cart.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/cart", { method: "POST", body: { productId: product.id, quantity: qty } });
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.success("Added to cart", `${qty} ${product.unit} of ${product.name}`);
      if (thenCheckout) router.push("/cart");
    } catch (e) {
      toast.error("Could not add to cart", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  async function toggleWishlist() {
    if (!user) return router.push("/login");
    setSaving(true);
    try {
      if (wishlisted) {
        await api(`/api/wishlist?productId=${product.id}`, { method: "DELETE" });
        setWishlisted(false);
        toast.info("Removed from wishlist", product.name);
      } else {
        await api("/api/wishlist", { method: "POST", body: { productId: product.id } });
        setWishlisted(true);
        toast.success("Saved to wishlist", product.name);
      }
    } catch (e) {
      toast.error("Wishlist failed", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-8 lg:px-8">
      <nav className="mb-5 flex flex-wrap items-center gap-2 text-xs text-ivory-mute">
        <Link href="/" className="hover:text-emerald">Home</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-emerald">Marketplace</Link>
        <span>/</span>
        {data.category && (
          <>
            <Link href={`/products?category=${data.category.id}`} className="hover:text-emerald">{data.category.name}</Link>
            <span>/</span>
          </>
        )}
        <span className="text-ivory-dim">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <Card className="overflow-hidden p-0">
            <Thumb src={product.imageUrl} alt={product.name} className="aspect-[4/3] w-full" />
          </Card>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <InfoTile icon={<Package className="h-4 w-4" />} label="SKU" value={product.sku ?? "—"} />
            <InfoTile icon={<Truck className="h-4 w-4" />} label="Dispatch from" value={`${seller?.city ?? "—"}, ${seller?.state ?? "—"}`} />
          </div>

          <Card className="mt-6 p-5">
            <h2 className="font-display text-base font-bold text-ivory">Product description</h2>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ivory-dim">{product.description}</p>
            {product.status !== "approved" && (
              <div className="mt-4 rounded-lg border border-warn/40 bg-warn/10 p-3 text-xs text-warn">
                Moderation status: <strong>{product.status}</strong>
                {product.moderationNote ? ` — ${product.moderationNote}` : ""}. Only the supplier and administrators can see this listing.
              </div>
            )}
          </Card>

          {tiers.length > 0 && (
            <Card className="mt-6 p-5">
              <h2 className="font-display text-base font-bold text-ivory">Bulk discount slabs</h2>
              <p className="mt-1 text-xs text-ivory-mute">Unit price improves automatically as your quantity grows.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <TierTile label={`Base · ${product.moq}+`} price={product.price} active={qty < (tiers[0]?.minQty ?? Infinity)} />
                {tiers.map((t) => (
                  <TierTile
                    key={t.id}
                    label={`${t.minQty}+ ${product.unit}`}
                    price={t.price}
                    active={qty >= t.minQty && (!tiers[tiers.indexOf(t) + 1] || qty < tiers[tiers.indexOf(t) + 1].minQty)}
                    saving={round2(((product.price - t.price) / product.price) * 100)}
                  />
                ))}
              </div>
            </Card>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {seller?.verificationStatus === "verified" && (
              <Badge tone="emerald"><BadgeCheck className="h-3 w-3" /> Verified manufacturer</Badge>
            )}
            <Badge tone="neutral">{product.unit} · MOQ {product.moq}</Badge>
            {product.stock > 0 ? <Badge tone={product.stock <= product.lowStockThreshold ? "warn" : "emerald"}>{product.stock.toLocaleString("en-IN")} in stock</Badge> : <Badge tone="danger">Out of stock</Badge>}
          </div>

          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight text-ivory">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Stars value={product.ratingAvg} size={16} />
            <span className="text-sm text-ivory-dim">{product.ratingAvg ? product.ratingAvg.toFixed(1) : "No ratings yet"}</span>
            <span className="text-xs text-ivory-mute">· {product.ratingCount} reviews · {product.unitsSold} units sold</span>
          </div>

          <Card className="mt-5 p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-display text-3xl font-extrabold text-emerald">{money(unitPrice)}</p>
                <p className="mt-1 text-xs text-ivory-mute">
                  per {product.unit}, exclusive of {product.gstRate}% GST
                  {product.mrp ? ` · MRP ${money(product.mrp)}` : ""}
                </p>
              </div>
              {nextTier && (
                <p className="text-xs text-gold">Add {(nextTier.minQty - qty).toLocaleString("en-IN")} more for {money(nextTier.price)}/{product.unit}</p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-end gap-3">
              <Field label={`Quantity (${product.unit})`} className="w-40">
                <div className="flex items-center gap-1 rounded-lg border border-graphite-3 bg-charcoal/60 p-1">
                  <button type="button" onClick={() => setQty((q) => Math.max(product.moq, q - Math.max(1, Math.round(product.moq / 4))))} className="grid h-8 w-8 place-items-center rounded-md text-ivory-dim hover:bg-graphite-2" aria-label="Decrease quantity">
                    <Minus aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    aria-label={`Quantity in ${product.unit}`}
                    value={qty}
                    min={product.moq}
                    max={product.stock}
                    onChange={(e) => setQty(Math.max(product.moq, Number(e.target.value) || product.moq))}
                    className="h-8 w-full min-w-0 bg-transparent text-center text-sm font-semibold text-ivory focus:outline-none"
                  />
                  <button type="button" onClick={() => setQty((q) => Math.min(product.stock, q + Math.max(1, Math.round(product.moq / 4))))} className="grid h-8 w-8 place-items-center rounded-md text-ivory-dim hover:bg-graphite-2" aria-label="Increase quantity">
                    <Plus aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </Field>
              <div className="flex-1 text-xs text-ivory-mute">
                Minimum order quantity is <strong className="text-ivory">{product.moq} {product.unit}</strong>.
                {qty > product.stock && <span className="ml-1 text-danger">Exceeds available stock.</span>}
              </div>
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl border border-graphite-3 bg-charcoal/50 p-4 text-sm">
              <Row label={`Taxable value (${qty} × ${money(unitPrice)})`} value={money(totals.taxable)} />
              <Row label={`GST @ ${product.gstRate}%`} value={money(totals.gst)} />
              <Row label="Freight & handling" value={totals.shipping === 0 ? "FREE" : money(totals.shipping)} />
              <div className="mt-2 flex items-center justify-between border-t border-graphite-3 pt-2">
                <span className="font-display text-sm font-bold text-ivory">Estimated total</span>
                <span className="font-display text-lg font-extrabold text-gold">{money(totals.grand)}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button size="lg" disabled={product.stock <= 0 || saving || qty > product.stock} loading={saving} onClick={() => addToCart(false)} icon={<ShoppingCart aria-hidden="true" className="h-4 w-4" />}>
                Add to cart
              </Button>
              <Button size="lg" variant="gold" disabled={product.stock <= 0 || saving || qty > product.stock} loading={saving} onClick={() => addToCart(true)}>
                Buy now
              </Button>
              <Button size="lg" variant="outline" aria-pressed={wishlisted} onClick={toggleWishlist} icon={<Heart aria-hidden="true" className={`h-4 w-4 ${wishlisted ? "fill-gold text-gold" : ""}`} />}>
                {wishlisted ? "Saved" : "Wishlist"}
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => (user ? setQuoteOpen(true) : router.push("/login"))} icon={<Handshake className="h-4 w-4" />}>
                Request quotation
              </Button>
              <Button variant="secondary" size="sm" onClick={() => (user ? setInquiryOpen(true) : router.push("/login"))} icon={<MessageSquareQuote className="h-4 w-4" />}>
                Ask the supplier
              </Button>
            </div>
          </Card>

          {seller && (
            <Card className="mt-6 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald/15 font-display text-base font-bold text-emerald">
                    {(seller.businessName ?? seller.name).slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <Link href={`/manufacturers/${seller.id}`} className="font-display text-base font-bold text-ivory hover:text-emerald">
                      {seller.businessName ?? seller.name}
                    </Link>
                    <p className="text-xs text-ivory-mute">
                      {seller.city}, {seller.state} · {seller.productCount} products · rated {seller.avgRating ? seller.avgRating.toFixed(1) : "—"}★
                    </p>
                  </div>
                </div>
                {seller.verificationStatus === "verified" && <Badge tone="emerald"><BadgeCheck className="h-3 w-3" /> Verified</Badge>}
              </div>
              {seller.bio && <p className="mt-3 text-xs leading-relaxed text-ivory-dim">{seller.bio}</p>}
              <div className="mt-4 grid gap-2 text-xs text-ivory-mute sm:grid-cols-2">
                <span>GSTIN: <strong className="text-ivory-dim">{seller.gstin ?? "—"}</strong></span>
                <span>On BULKBRIDGE since <strong className="text-ivory-dim">{formatDate(new Date())}</strong></span>
              </div>
              <div className="mt-4 flex gap-2">
                <Link href={`/manufacturers/${seller.id}`} className="inline-flex h-9 items-center rounded-lg border border-graphite-3 px-4 text-sm font-semibold text-ivory-dim transition hover:border-emerald hover:text-emerald">
                  View supplier profile
                </Link>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* --------------------------------- reviews -------------------------------- */}
      <section className="mt-14">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-ivory">Buyer reviews</h2>
            <p className="mt-1 text-sm text-ivory-mute">
              Only buyers with delivered orders can rate this product.
            </p>
          </div>
          {user && !isOwner && (
            <Button variant="outline" size="sm" onClick={() => setReviewOpen(true)}>
              Write a review
            </Button>
          )}
        </div>

        {reviews.length === 0 ? (
          <EmptyState title="No reviews yet" message="Be the first buyer to rate this product after your order is delivered." />
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <Card key={r.id} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ivory">{r.author?.businessName ?? r.author?.name ?? "Verified buyer"}</p>
                    <Stars value={r.rating} />
                  </div>
                  <span className="text-[11px] text-ivory-mute">{formatDate(r.createdAt)}</span>
                </div>
                <p className="mt-2 font-display text-sm font-semibold text-gold">{r.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ivory-dim">{r.comment}</p>
              </Card>
            ))}
          </div>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-xl font-bold text-ivory">Related products</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={{ ...p, price: Number(p.price), ratingAvg: Number(p.ratingAvg), seller: seller ? { id: seller.id, businessName: seller.businessName, name: seller.name, city: seller.city, verificationStatus: seller.verificationStatus } : null, category: data.category }}
              />
            ))}
          </div>
        </section>
      )}

      {quoteOpen && (
        <QuoteModal open={quoteOpen} onClose={() => setQuoteOpen(false)} product={product} sellerId={seller?.id ?? 0} defaultQty={qty} onDone={reload} />
      )}
      <InquiryModal open={inquiryOpen} onClose={() => setInquiryOpen(false)} product={product} />
      <ReviewModal open={reviewOpen} onClose={() => setReviewOpen(false)} productId={product.id} onDone={reload} />
    </main>
  );
}

function LinkButtonBack() {
  return (
    <Link href="/products" className="inline-flex h-10 items-center rounded-lg border border-graphite-3 px-4 text-sm font-semibold text-ivory-dim hover:border-emerald hover:text-emerald">
      Back to marketplace
    </Link>
  );
}

function InfoTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-graphite-3 bg-graphite/60 p-3">
      <span className="text-emerald">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] tracking-wider text-ivory-mute uppercase">{label}</p>
        <p className="truncate text-sm font-semibold text-ivory">{value}</p>
      </div>
    </div>
  );
}

function TierTile({ label, price, active, saving }: { label: string; price: number; active: boolean; saving?: number }) {
  return (
    <div className={`rounded-xl border p-3 ${active ? "border-emerald/60 bg-emerald/10" : "border-graphite-3 bg-charcoal/50"}`}>
      <p className="text-[11px] tracking-wide text-ivory-mute uppercase">{label}</p>
      <p className={`mt-1 font-display text-lg font-bold ${active ? "text-emerald" : "text-ivory"}`}>{money(price)}</p>
      {saving ? <p className="text-[11px] text-gold">Save {saving.toFixed(1)}% vs base</p> : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-ivory-mute">{label}</span>
      <span className="font-semibold text-ivory-dim">{value}</span>
    </div>
  );
}

function QuoteModal({
  open,
  onClose,
  product,
  sellerId,
  defaultQty,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  product: { id: number; name: string; moq: number; price: number; unit: string };
  sellerId: number;
  defaultQty: number;
  onDone: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    quantity: defaultQty,
    targetPrice: String(Math.round(product.price * 0.92)),
    message: "",
    validityDays: 15,
  }));
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const message = form.message.trim();
    if (message.length < 10) {
      toast.error("Requirements too short", "Please add at least 10 characters of context.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/quotations", {
        method: "POST",
        body: {
          sellerId,
          productId: product.id,
          quantity: Number(form.quantity),
          targetPrice: form.targetPrice ? Number(form.targetPrice) : undefined,
          message,
          validityDays: Number(form.validityDays),
        },
      });
      toast.success("Quotation requested", "The supplier has been notified and will respond shortly.");
      onClose();
      onDone();
    } catch (err) {
      toast.error("Could not send request", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Request a wholesale quotation" description={`Negotiate bulk pricing for ${product.name}.`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quantity" required>
            <Input type="number" min={product.moq} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} required />
          </Field>
          <Field label={`Target price per ${product.unit}`} hint={`Listed price is ${money(product.price)}`}>
            <Input type="number" min={1} step="0.01" value={form.targetPrice} onChange={(e) => setForm({ ...form, targetPrice: e.target.value })} />
          </Field>
        </div>
        <Field label="Validity (days)">
          <Select value={form.validityDays} onChange={(e) => setForm({ ...form, validityDays: Number(e.target.value) })}>
            {[7, 15, 30, 60].map((d) => <option key={d} value={d}>{d} days</option>)}
          </Select>
        </Field>
        <Field label="Requirements" required hint="Packaging, delivery schedule, credit terms, customisation…">
          <Textarea rows={4} minLength={10} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="We need 5,000 units delivered to Delhi NCR in two shipments with 30-day credit." required />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Send request</Button>
        </div>
      </form>
    </Modal>
  );
}

function InquiryModal({ open, onClose, product }: { open: boolean; onClose: () => void; product: { id: number; name: string } }) {
  const toast = useToast();
  const [form, setForm] = useState({ subject: "", message: "" });
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const subject = form.subject.trim();
    const message = form.message.trim();
    if (subject.length < 3 || message.length < 10) {
      toast.error("Incomplete inquiry", "Enter a subject (3+ chars) and message (10+ chars).");
      return;
    }
    setSaving(true);
    try {
      await api("/api/inquiries", { method: "POST", body: { productId: product.id, subject, message } });
      toast.success("Inquiry sent", "The supplier will reply from their dashboard.");
      setForm({ subject: "", message: "" });
      onClose();
    } catch (err) {
      toast.error("Could not send inquiry", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ask the supplier" description={`Direct inquiry about ${product.name}.`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Subject" required>
          <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Custom packaging options" required minLength={3} />
        </Field>
        <Field label="Message" required>
          <Textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Ask about lead times, samples, certifications…" required minLength={10} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Send inquiry</Button>
        </div>
      </form>
    </Modal>
  );
}

function ReviewModal({ open, onClose, productId, onDone }: { open: boolean; onClose: () => void; productId: number; onDone: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ rating: 5, title: "", comment: "" });
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const title = form.title.trim();
    const comment = form.comment.trim();
    if (title.length < 3 || comment.length < 10) {
      toast.error("Incomplete review", "Enter a headline (3+ chars) and review comment (10+ chars).");
      return;
    }
    setSaving(true);
    try {
      await api("/api/reviews", { method: "POST", body: { productId, rating: form.rating, title, comment } });
      toast.success("Review published", "Thank you for helping other buyers.");
      onClose();
      onDone();
    } catch (err) {
      toast.error("Review not saved", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Rate this product" description="Reviews are limited to buyers with a delivered order.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Rating" required>
          <div role="radiogroup" aria-label="Product star rating" className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Rate ${n} out of 5 stars`}
                aria-pressed={form.rating === n}
                onClick={() => setForm({ ...form, rating: n })}
                className={`grid h-10 w-10 place-items-center rounded-lg border font-display font-bold transition ${
                  n <= form.rating ? "border-gold bg-gold/15 text-gold" : "border-graphite-3 text-ivory-mute hover:border-gold/50"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Headline" required>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} minLength={3} required placeholder="Consistent quality, fast dispatch" />
        </Field>
        <Field label="Your experience" required>
          <Textarea rows={4} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} minLength={10} required />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Publish review</Button>
        </div>
      </form>
    </Modal>
  );
}
