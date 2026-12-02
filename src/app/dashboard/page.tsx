"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeIndianRupee,
  Boxes,
  Handshake,
  Heart,
  MessageSquareQuote,
  Package,
  ShoppingCart,
  Star,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useSession } from "@/lib/session-store";
import { DashboardShell } from "@/components/dashboard-shell";
import { BarChart, DonutChart, LineChart, ProgressBar } from "@/components/charts";
import { Badge, Button, Card, EmptyState, Loading, SectionTitle, Stat, StatusBadge, Table, TD, TH, THead, TR } from "@/components/ui";
import { formatDate, money, num } from "@/lib/utils";

type DashboardData = {
  role: string;
  stats: Record<string, number>;
  ordersByStatus: Array<{ status: string; count: number }>;
  monthly: Array<{ month: string; revenue?: number; spend?: number; orders?: number }>;
  lowStock?: Array<{ id: number; name: string; sku: string | null; stock: number; unit: string; threshold: number }>;
  topProducts?: Array<{ name: string; units: number; revenue: number }>;
  categorySpend?: Array<{ name: string; spend: number }>;
  recentOrders: Array<{ id: number; orderNumber: string; status: string; paymentStatus: string; total: number; createdAt: string; buyer?: string; seller?: string }>;
  recommended?: Array<{ id: number; name: string; imageUrl: string | null; price: number; moq: number; unit: string; stock: number; ratingAvg: number; ratingCount: number; sku: string | null; gstRate: number }>;
};

export default function DashboardPage() {
  const { user } = useSession();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DashboardData>("/api/dashboard")
      .then((r) => { setData(r); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : "Dashboard unavailable"))
      .finally(() => setLoading(false));
  }, []);

  const isManufacturer = user?.role === "manufacturer";

  return (
    <DashboardShell
      title={isManufacturer ? "Supplier overview" : "Buyer overview"}
      subtitle={isManufacturer ? "Catalogue health, incoming orders and sales performance." : "Purchasing activity, order tracking and spend analytics."}
      actions={
        isManufacturer ? (
          <Link href="/dashboard/products"><Button size="sm">Add product</Button></Link>
        ) : (
          <Link href="/products"><Button size="sm">Browse marketplace</Button></Link>
        )
      }
    >
      {loading && <Loading label="Building your dashboard…" />}
      {error && <EmptyState icon={<AlertTriangle className="h-8 w-8" />} title="Dashboard unavailable" message={error} />}

      {data && !loading && (
        <div className="space-y-6">
          {isManufacturer ? <ManufacturerView data={data} /> : <BuyerView data={data} />}
        </div>
      )}
    </DashboardShell>
  );
}

function ManufacturerView({ data }: { data: DashboardData }) {
  const s = data.stats;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total revenue" value={money(s.revenue ?? 0)} delta={`${s.deliveredOrders ?? 0} delivered orders`} icon={<BadgeIndianRupee className="h-5 w-5" />} />
        <Stat label="Orders received" value={s.orders ?? 0} delta={`${data.ordersByStatus.find((o) => o.status === "pending")?.count ?? 0} awaiting acceptance`} icon={<ShoppingCart className="h-5 w-5" />} tone="gold" />
        <Stat label="Catalogue" value={`${s.approved ?? 0} live`} delta={`${s.pendingApproval ?? 0} pending approval`} icon={<Boxes className="h-5 w-5" />} />
        <Stat label="Inventory value" value={money(s.stockValue ?? 0)} delta={`${(s.stockUnits ?? 0).toLocaleString("en-IN")} units on hand`} icon={<Package className="h-5 w-5" />} tone="neutral" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open quotations" value={s.openQuotations ?? 0} delta={`${s.wonQuotations ?? 0} converted`} icon={<Handshake className="h-5 w-5" />} tone="gold" />
        <Stat label="Customer inquiries" value={s.openInquiries ?? 0} delta={`${s.inquiries ?? 0} all time`} icon={<MessageSquareQuote className="h-5 w-5" />} />
        <Stat label="Supplier rating" value={`${(s.avgRating ?? 0).toFixed(1)} ★`} delta={`${s.reviewCount ?? 0} buyer reviews`} icon={<Star className="h-5 w-5" />} tone="gold" />
        <Stat label="Paid revenue" value={money(s.paidRevenue ?? 0)} delta="Settled payments" icon={<Wallet className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <SectionTitle title="Revenue trend" subtitle="Monthly order value across your catalogue." />
          <LineChart data={data.monthly.map((m) => ({ label: m.month, value: m.revenue ?? 0 }))} prefix="₹" />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Order pipeline" subtitle="Live distribution by status." />
          <DonutChart data={data.ordersByStatus.map((o) => ({ label: o.status, value: o.count }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title="Top selling products" subtitle="Units shipped across accepted orders." />
          {data.topProducts && data.topProducts.length > 0 ? (
            <Table className="border-0">
              <THead><TR><TH>Product</TH><TH className="text-right">Units</TH><TH className="text-right">Revenue</TH></TR></THead>
              <tbody>
                {data.topProducts.map((p) => (
                  <TR key={p.name}><TD className="font-semibold text-ivory">{p.name}</TD><TD className="text-right">{p.units}</TD><TD className="text-right text-emerald">{money(p.revenue)}</TD></TR>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="No sales yet" message="Once orders are accepted and delivered your best sellers appear here." />
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle title="Low stock alerts" subtitle="Products at or below their reorder threshold." action={<Link href="/dashboard/inventory"><Button size="sm" variant="outline">Manage inventory</Button></Link>} />
          {data.lowStock && data.lowStock.length > 0 ? (
            <div className="space-y-3">
              {data.lowStock.map((p) => (
                <div key={p.id}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Link href={`/dashboard/products?edit=${p.id}`} className="truncate font-semibold text-ivory hover:text-emerald">{p.name}</Link>
                    <Badge tone={p.stock === 0 ? "danger" : "warn"}>{p.stock} {p.unit}</Badge>
                  </div>
                  <div className="mt-1"><ProgressBar value={p.stock} max={Math.max(p.threshold * 2, 1)} tone={p.stock === 0 ? "danger" : "gold"} /></div>
                  <p className="mt-0.5 text-[10px] text-ivory-mute">Threshold {p.threshold} · SKU {p.sku}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="Inventory is healthy" message="No product has dropped below its reorder threshold." />
          )}
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle title="Recent orders" subtitle="Latest purchase orders raised against your catalogue." action={<Link href="/dashboard/orders"><Button size="sm" variant="outline">Open order desk</Button></Link>} />
        {data.recentOrders.length === 0 ? (
          <EmptyState icon={<Truck className="h-8 w-8" />} title="No orders yet" message="Your products are live — incoming orders will appear here in real time." />
        ) : (
          <Table className="border-0">
            <THead><TR><TH>Order</TH><TH>Buyer</TH><TH>Date</TH><TH>Status</TH><TH>Payment</TH><TH className="text-right">Value</TH></TR></THead>
            <tbody>
              {data.recentOrders.map((o) => (
                <TR key={o.id}>
                  <TD><Link href={`/orders/${o.id}`} className="font-semibold text-emerald hover:underline">{o.orderNumber}</Link></TD>
                  <TD>{o.buyer}</TD>
                  <TD className="text-xs">{formatDate(o.createdAt)}</TD>
                  <TD><StatusBadge status={o.status} /></TD>
                  <TD><StatusBadge status={o.paymentStatus} /></TD>
                  <TD className="text-right font-semibold text-gold">{money(o.total)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

function BuyerView({ data }: { data: DashboardData }) {
  const s = data.stats;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total spend" value={money(s.spend ?? 0)} delta={`${s.orders ?? 0} orders placed`} icon={<BadgeIndianRupee className="h-5 w-5" />} />
        <Stat label="In transit" value={s.inTransit ?? 0} delta={`${s.delivered ?? 0} delivered`} icon={<Truck className="h-5 w-5" />} tone="gold" />
        <Stat label="Awaiting payment" value={s.unpaid ?? 0} delta="Settle from the order page" icon={<Wallet className="h-5 w-5" />} tone={s.unpaid ? "danger" : "neutral"} />
        <Stat label="Cart" value={`${s.cartItems ?? 0} lines`} delta={`${s.cartUnits ?? 0} units staged`} icon={<ShoppingCart className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open quotations" value={s.openQuotations ?? 0} delta={`${s.quotations ?? 0} total requests`} icon={<Handshake className="h-5 w-5" />} tone="gold" />
        <Stat label="Wishlist" value={s.wishlistItems ?? 0} icon={<Heart className="h-5 w-5" />} />
        <Stat label="Reviews written" value={s.reviewsWritten ?? 0} icon={<Star className="h-5 w-5" />} />
        <Stat label="Unread alerts" value={s.unreadNotifications ?? 0} icon={<TrendingUp className="h-5 w-5" />} tone="neutral" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <SectionTitle title="Purchase trend" subtitle="Monthly spend across all suppliers." />
          <LineChart data={data.monthly.map((m) => ({ label: m.month, value: m.spend ?? 0 }))} color="#D6AD63" prefix="₹" />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Spend by category" />
          {data.categorySpend && data.categorySpend.length ? (
            <BarChart data={data.categorySpend.map((c) => ({ label: c.name.split(" ")[0], value: c.spend }))} color="#D6AD63" prefix="₹" height={170} />
          ) : (
            <EmptyState title="No purchases yet" message="Category spend appears after your first delivered order." />
          )}
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle title="Recent orders" subtitle="Track acceptance, dispatch and delivery." action={<Link href="/orders"><Button size="sm" variant="outline">All orders</Button></Link>} />
        {data.recentOrders.length === 0 ? (
          <EmptyState icon={<Package className="h-8 w-8" />} title="No orders yet" message="Add products to your cart and check out to create your first purchase order."
            action={<Link href="/products"><Button>Start sourcing</Button></Link>} />
        ) : (
          <Table className="border-0">
            <THead><TR><TH>Order</TH><TH>Supplier</TH><TH>Date</TH><TH>Status</TH><TH>Payment</TH><TH className="text-right">Value</TH></TR></THead>
            <tbody>
              {data.recentOrders.map((o) => (
                <TR key={o.id}>
                  <TD><Link href={`/orders/${o.id}`} className="font-semibold text-emerald hover:underline">{o.orderNumber}</Link></TD>
                  <TD>{o.seller}</TD>
                  <TD className="text-xs">{formatDate(o.createdAt)}</TD>
                  <TD><StatusBadge status={o.status} /></TD>
                  <TD><StatusBadge status={o.paymentStatus} /></TD>
                  <TD className="text-right font-semibold text-gold">{money(o.total)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {data.recommended && data.recommended.length > 0 && (
        <Card className="p-5">
          <SectionTitle title="Recommended for you" subtitle="Highest rated live listings across the marketplace." action={<Link href="/products"><Button size="sm" variant="outline">See all</Button></Link>} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.recommended.map((p) => (
              <Link key={p.id} href={`/products/${p.id}`} className="card-hover overflow-hidden rounded-xl border border-graphite-3">
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt={p.name} className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="grid aspect-[4/3] place-items-center bg-graphite-2"><Users className="h-6 w-6 text-ivory-mute" /></div>
                )}
                <div className="p-3">
                  <p className="line-clamp-2 text-xs font-semibold text-ivory">{p.name}</p>
                  <p className="mt-1 font-display text-sm font-bold text-emerald">{money(num(p.price))}</p>
                  <p className="text-[10px] text-ivory-mute">MOQ {p.moq} {p.unit} · {p.ratingAvg ? `${p.ratingAvg.toFixed(1)}★` : "New"}</p>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
