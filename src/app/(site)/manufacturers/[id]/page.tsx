import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { db } from "@/db";
import { users, products, orders, reviews, categories } from "@/db/schema";
import { ProductCard } from "@/components/product-card";
import { Badge, Card, EmptyState, Stars } from "@/components/ui";
import { formatDate, money, num } from "@/lib/utils";
import { parsePositiveIntParam } from "@/lib/validators";
import { BadgeCheck, Building2, Globe, Mail, MapPin, Phone, ShieldCheck, Truck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supplierId = parsePositiveIntParam(id);
  if (!supplierId) notFound();

  const [supplier] = await db.select().from(users).where(eq(users.id, supplierId)).limit(1);
  if (!supplier || supplier.role !== "manufacturer" || supplier.suspended) notFound();

  const [supplierProducts, orderAgg, supplierReviews, categoryRows] = await Promise.all([
    db
      .select({ product: products, category: categories })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.sellerId, supplierId), eq(products.status, "approved")))
      .limit(24),
    db
      .select({
        total: orders.id,
      })
      .from(orders)
      .where(and(eq(orders.sellerId, supplierId), eq(orders.status, "delivered"))),
    db
      .select({ review: reviews, author: users })
      .from(reviews)
      .leftJoin(users, eq(reviews.userId, users.id))
      .where(eq(reviews.sellerId, supplierId))
      .limit(6),
    db.select().from(categories),
  ]);

  const delivered = orderAgg.length;
  const rating = supplierReviews.length
    ? supplierReviews.reduce((s, r) => s + r.review.rating, 0) / supplierReviews.length
    : 0;

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-ivory-mute">
        <Link href="/" className="hover:text-emerald">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/manufacturers" className="hover:text-emerald">Suppliers</Link>
        <span aria-hidden="true">/</span>
        <span className="text-ivory-dim">{supplier.businessName ?? supplier.name}</span>
      </nav>

      <Card className="grid-noise overflow-hidden">
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start gap-5">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-emerald font-display text-xl font-extrabold text-charcoal">
              {(supplier.businessName ?? supplier.name).slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-ivory sm:text-3xl">
                  {supplier.businessName ?? supplier.name}
                </h1>
                {supplier.verificationStatus === "verified" && (
                  <Badge tone="emerald"><BadgeCheck aria-hidden="true" className="h-3 w-3" /> Verified manufacturer</Badge>
                )}
              </div>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ivory-dim">{supplier.bio}</p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-ivory-mute">
                <span className="flex items-center gap-1.5"><MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {supplier.city}, {supplier.state}, {supplier.country}</span>
                {supplier.phone && <span className="flex items-center gap-1.5"><Phone aria-hidden="true" className="h-3.5 w-3.5" /> {supplier.phone}</span>}
                <span className="flex items-center gap-1.5"><Mail aria-hidden="true" className="h-3.5 w-3.5" /> {supplier.email}</span>
                {supplier.website && <span className="flex items-center gap-1.5"><Globe aria-hidden="true" className="h-3.5 w-3.5" /> {supplier.website}</span>}
                <span className="flex items-center gap-1.5"><ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" /> GSTIN {supplier.gstin ?? "—"}</span>
              </div>
            </div>
          </div>

          <dl className="mt-6 grid gap-3 border-t border-graphite-3 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Live products", value: String(supplierProducts.length), icon: Building2 },
              { label: "Orders fulfilled", value: String(delivered), icon: Truck },
              { label: "Buyer rating", value: rating ? `${rating.toFixed(1)} / 5` : "Not rated", icon: BadgeCheck },
              { label: "Member since", value: formatDate(supplier.createdAt), icon: ShieldCheck },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-graphite-3 bg-charcoal/50 p-4">
                <m.icon aria-hidden="true" className="h-4 w-4 text-gold" />
                <dt className="mt-2 text-[11px] tracking-wider text-ivory-mute uppercase">{m.label}</dt>
                <dd className="font-display text-lg font-bold text-ivory">{m.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-ivory">Supplier catalogue</h2>
          <Link href={`/products?q=${encodeURIComponent(supplier.businessName ?? supplier.name)}`} className="text-sm font-semibold text-emerald hover:underline">
            Search all their listings →
          </Link>
        </div>

        {supplierProducts.length === 0 ? (
          <EmptyState title="No approved products yet" message="This manufacturer has not published any live listings." />
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {supplierProducts.map(({ product, category }) => (
              <ProductCard
                key={product.id}
                product={{
                  id: product.id,
                  name: product.name,
                  sku: product.sku,
                  imageUrl: product.imageUrl,
                  unit: product.unit,
                  moq: product.moq,
                  price: num(product.price),
                  gstRate: num(product.gstRate),
                  stock: product.stock,
                  ratingAvg: num(product.ratingAvg),
                  ratingCount: product.ratingCount,
                  seller: { id: supplier.id, businessName: supplier.businessName, name: supplier.name, city: supplier.city, verificationStatus: supplier.verificationStatus },
                  category: category ? { name: category.name } : null,
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="font-display text-xl font-bold text-ivory">Buyer reviews</h2>
          {supplierReviews.length === 0 ? (
            <EmptyState title="No reviews yet" message="Reviews appear once buyers receive delivered orders." />
          ) : (
            <div className="mt-4 grid gap-3">
              {supplierReviews.map(({ review, author }) => (
                <Card key={review.id} className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ivory">{author?.businessName ?? author?.name ?? "Buyer"}</p>
                      <Stars value={review.rating} />
                    </div>
                    <span className="text-[11px] text-ivory-mute">{formatDate(review.createdAt)}</span>
                  </div>
                  <p className="mt-2 font-display text-sm font-semibold text-gold">{review.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ivory-dim">{review.comment}</p>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-ivory">Trade with this supplier</h2>
          <Card className="mt-4 p-5">
            <p className="text-sm leading-relaxed text-ivory-dim">
              Add products to your cart for instant wholesale pricing, or open a negotiation with a
              quotation request for volumes above the published slabs.
            </p>
            <ul className="mt-4 space-y-2 text-xs text-ivory-mute">
              <li>• Published MOQ: {supplierProducts[0]?.product.moq ?? "—"} units minimum on most lines</li>
              <li>• Categories: {Array.from(new Set(supplierProducts.map((p) => p.category?.name).filter(Boolean))).join(", ") || "General"}</li>
              <li>• Payment: UPI, card, net banking or trade credit (simulated gateway)</li>
              <li>• GST invoicing generated automatically on dispatch</li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/quotations" className="inline-flex h-10 items-center rounded-lg bg-emerald px-4 font-display text-sm font-bold text-charcoal transition hover:bg-emerald-dark hover:text-ivory">
                Request a quotation
              </Link>
              <Link href="/products" className="inline-flex h-10 items-center rounded-lg border border-graphite-3 px-4 font-display text-sm font-bold text-ivory transition hover:border-emerald hover:text-emerald">
                Browse marketplace
              </Link>
            </div>
            {supplierProducts[0] && (
              <p className="mt-4 text-xs text-ivory-mute">
                Entry price on this catalogue: <span className="font-semibold text-gold">{money(num(supplierProducts[0].product.price))}</span> per {supplierProducts[0].product.unit}
              </p>
            )}
          </Card>
          <p className="mt-3 text-[11px] text-ivory-mute">
            {categoryRows.length} marketplace categories available across BULKBRIDGE.
          </p>
        </div>
      </section>
    </main>
  );
}
