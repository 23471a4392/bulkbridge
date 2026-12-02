import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, orders, products, users } from "@/db/schema";
import { ProductCard } from "@/components/product-card";
import { Badge } from "@/components/ui";
import { num } from "@/lib/utils";
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  FileText,
  Handshake,
  Package,
  Search,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [featured, cats, stats, suppliers] = await Promise.all([
    db
      .select({ product: products, seller: users, category: categories })
      .from(products)
      .leftJoin(users, eq(products.sellerId, users.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.status, "approved"))
      .orderBy(desc(sql`${products.unitsSold}::int`), desc(products.createdAt))
      .limit(8),
    db.select().from(categories).limit(8),
    (async () => {
      const [p, sup, buy, vol] = await Promise.all([
        db.select({ n: sql<number>`count(*)::int` }).from(products).where(eq(products.status, "approved")),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(users)
          .where(and(eq(users.role, "manufacturer"), eq(users.verificationStatus, "verified"))),
        db
          .select({ n: sql<number>`count(*)::int` })
          .from(users)
          .where(sql`${users.role} IN ('retailer','wholesaler')`),
        db.select({ v: sql<number>`coalesce(sum(${orders.total}),0)::float` }).from(orders),
      ]);
      return {
        products: Number(p[0]?.n ?? 0),
        suppliers: Number(sup[0]?.n ?? 0),
        buyers: Number(buy[0]?.n ?? 0),
        volume: Number(vol[0]?.v ?? 0),
      };
    })(),
    db
      .select({
        id: users.id,
        name: users.name,
        businessName: users.businessName,
        city: users.city,
        state: users.state,
        bio: users.bio,
        productCount: sql<number>`(select count(*) from ${products} where ${products.sellerId} = ${users.id} and ${products.status} = 'approved')::int`,
      })
      .from(users)
      .where(and(eq(users.role, "manufacturer"), eq(users.verificationStatus, "verified"), eq(users.suspended, false)))
      .orderBy(desc(sql`(select count(*) from ${products} where ${products.sellerId} = ${users.id})`))
      .limit(4),
  ]);

  const s = stats;

  return (
    <main>
      {/* ---------------------------------- hero --------------------------------- */}
      <section className="grid-noise border-b border-graphite-3">
        <div className="mx-auto grid max-w-[1400px] gap-12 px-4 py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:px-8 lg:py-24">
          <div className="animate-fade-up">
            <Badge tone="gold">India&apos;s verified B2B wholesale network</Badge>
            <h1 className="mt-5 font-display text-4xl leading-[1.08] font-extrabold text-ivory sm:text-5xl lg:text-6xl">
              Source wholesale at <span className="text-emerald">factory prices</span>, sell at{" "}
              <span className="text-gold">scale</span>.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ivory-dim">
              BULKBRIDGE is a complete wholesale marketplace: verified manufacturers publish tiered
              bulk pricing, wholesalers and retailers negotiate quotations, and every order flows
              through acceptance, GST invoicing, shipping and payment tracking.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/products"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-emerald px-6 font-display text-sm font-bold text-charcoal transition hover:bg-emerald-dark hover:text-ivory"
              >
                <Search className="h-4 w-4" /> Browse the marketplace
              </Link>
              <Link
                href="/register"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-gold/60 px-6 font-display text-sm font-bold text-gold transition hover:bg-gold hover:text-charcoal"
              >
                Register your business <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <dl className="mt-10 grid max-w-lg grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Live products", value: Number(s?.products ?? 0), icon: Boxes },
                { label: "Verified suppliers", value: Number(s?.suppliers ?? 0), icon: BadgeCheck },
                { label: "Registered buyers", value: Number(s?.buyers ?? 0), icon: Users },
                { label: "Traded value", value: `₹${Math.round(num(s?.volume ?? 0) / 1000)}k`, icon: FileText },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-graphite-3 bg-graphite/60 p-3">
                  <item.icon className="h-4 w-4 text-emerald" />
                  <dt className="mt-2 font-display text-xl font-bold text-ivory">{item.value}</dt>
                  <dd className="text-[11px] leading-tight text-ivory-mute">{item.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="overflow-hidden rounded-2xl border border-graphite-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://images.pexels.com/photos/4487363/pexels-photo-4487363.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200"
                alt="BULKBRIDGE fulfilment warehouse"
                className="h-[320px] w-full object-cover lg:h-[440px]"
              />
            </div>
            <div className="absolute -bottom-6 -left-4 w-[min(20rem,88%)] rounded-2xl border border-graphite-3 bg-charcoal/95 p-4 shadow-2xl backdrop-blur">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald" />
                <p className="font-display text-sm font-bold text-ivory">Trade assurance built in</p>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-ivory-mute">
                <li>• GSTIN verification before listing</li>
                <li>• Admin product moderation queue</li>
                <li>• Escrow-style simulated payments</li>
                <li>• Carrier tracking on every shipment</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------- categories ------------------------------ */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-ivory">Shop by category</h2>
            <p className="mt-1 text-sm text-ivory-mute">Eight curated verticals with live supplier inventory.</p>
          </div>
          <Link href="/categories" className="text-sm font-semibold text-emerald hover:underline">
            View all categories →
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {cats.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.id}`}
              className="card-hover flex items-center justify-between rounded-xl border border-graphite-3 bg-graphite/60 p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-ivory">{c.name}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-ivory-mute">{c.description}</p>
              </div>
              <Package className="h-5 w-5 shrink-0 text-gold" />
            </Link>
          ))}
        </div>
      </section>

      {/* ------------------------------ featured items ---------------------------- */}
      <section className="border-y border-graphite-3 bg-graphite/30">
        <div className="mx-auto max-w-[1400px] px-4 py-16 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-ivory">Top moving wholesale products</h2>
              <p className="mt-1 text-sm text-ivory-mute">
                Approved listings from verified manufacturers with tiered bulk pricing.
              </p>
            </div>
            <Link href="/products" className="text-sm font-semibold text-emerald hover:underline">
              Browse all products →
            </Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map(({ product, seller, category }) => (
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
                  seller: seller
                    ? { id: seller.id, businessName: seller.businessName, name: seller.name, city: seller.city, verificationStatus: seller.verificationStatus }
                    : null,
                  category: category ? { name: category.name } : null,
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------- suppliers ------------------------------- */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 lg:px-8">
        <h2 className="font-display text-2xl font-bold text-ivory">Verified manufacturers</h2>
        <p className="mt-1 text-sm text-ivory-mute">
          Every supplier passes GSTIN and document checks before their catalogue goes live.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {suppliers.map((sup) => (
            <Link
              key={sup.id}
              href={`/manufacturers/${sup.id}`}
              className="card-hover rounded-2xl border border-graphite-3 bg-graphite/60 p-5"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald/15 font-display text-sm font-bold text-emerald">
                  {(sup.businessName ?? sup.name).slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-ivory">{sup.businessName ?? sup.name}</p>
                  <p className="truncate text-[11px] text-ivory-mute">
                    {sup.city}, {sup.state}
                  </p>
                </div>
              </div>
              <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-ivory-mute">{sup.bio}</p>
              <div className="mt-4 flex items-center justify-between border-t border-graphite-3 pt-3">
                <span className="text-[11px] text-ivory-mute">{Number(sup.productCount)} live products</span>
                <Badge tone="emerald">
                  <BadgeCheck className="h-3 w-3" /> Verified
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ------------------------------- how it works ----------------------------- */}
      <section className="border-t border-graphite-3 bg-charcoal">
        <div className="mx-auto max-w-[1400px] px-4 py-16 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-ivory">How BULKBRIDGE works</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, step: "01", title: "Register & verify", text: "Manufacturers submit GSTIN and business details. An administrator verifies the account before listings go live." },
              { icon: Boxes, step: "02", title: "List with tiers", text: "Publish products with MOQ, wholesale price, GST rate, stock levels and quantity-based discount slabs." },
              { icon: Handshake, step: "03", title: "Negotiate & order", text: "Buyers add to cart, request quotations and counter prices. Accepted quotations convert into real orders." },
              { icon: Truck, step: "04", title: "Ship, pay, invoice", text: "Suppliers accept, dispatch with tracking numbers, buyers pay via UPI/card/net banking and download GST invoices." },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-graphite-3 bg-graphite/50 p-5">
                <div className="flex items-center justify-between">
                  <item.icon className="h-6 w-6 text-emerald" />
                  <span className="font-display text-2xl font-extrabold text-graphite-3">{item.step}</span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-ivory">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ivory-mute">{item.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald/30 bg-emerald/10 p-8 lg:flex-row lg:items-center">
            <div>
              <h3 className="font-display text-xl font-bold text-ivory">Ready to trade at wholesale scale?</h3>
              <p className="mt-1 text-sm text-ivory-dim">
                Create a manufacturer, wholesaler or retailer account — it takes under a minute.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex h-11 items-center rounded-lg bg-emerald px-6 font-display text-sm font-bold text-charcoal transition hover:bg-emerald-dark hover:text-ivory"
              >
                Create free account
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-lg border border-graphite-3 px-6 font-display text-sm font-bold text-ivory transition hover:border-emerald hover:text-emerald"
              >
                Sign in to demo
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
