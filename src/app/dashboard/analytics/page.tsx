"use client";

import { useEffect, useState } from "react";
import { BarChart3, BadgeIndianRupee, Package, TrendingUp } from "lucide-react";
import { api } from "@/lib/client-api";
import { useSession } from "@/lib/session-store";
import { DashboardShell } from "@/components/dashboard-shell";
import { BarChart, DonutChart, LineChart, ProgressBar } from "@/components/charts";
import { Card, EmptyState, Loading, SectionTitle, Stat, Table, TD, TH, THead, TR } from "@/components/ui";
import { money, num } from "@/lib/utils";

type Dash = {
  role: string;
  stats: Record<string, number>;
  ordersByStatus: Array<{ status: string; count: number }>;
  monthly: Array<{ month: string; revenue?: number; spend?: number; orders?: number }>;
  topProducts?: Array<{ name: string; units: number; revenue: number }>;
  categorySpend?: Array<{ name: string; spend: number }>;
  lowStock?: Array<{ name: string; stock: number; threshold: number; unit: string }>;
};

type OrderRow = { id: number; orderNumber: string; total: number; status: string; createdAt: string; items: Array<{ quantity: number; unitPrice: number; gstRate: number }> };

export default function AnalyticsPage() {
  const { user } = useSession();
  const [data, setData] = useState<Dash | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      try {
        const [dash, orderRes] = await Promise.all([
          api<Dash>("/api/dashboard"),
          api<{ items: OrderRow[] }>("/api/orders", { params: { scope: user.role === "manufacturer" ? "sell" : "buy", limit: 50 } }),
        ]);
        setData(dash);
        setOrders(orderRes.items);
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const isManufacturer = user?.role === "manufacturer";

  if (loading)
    return (
      <DashboardShell title="Sales analytics">
        <Loading label="Crunching your trading data…" />
      </DashboardShell>
    );

  if (!data)
    return (
      <DashboardShell title="Sales analytics">
        <EmptyState icon={<BarChart3 className="h-8 w-8" />} title="Analytics unavailable" message="Analytics require trading activity. Place or receive a few orders first." />
      </DashboardShell>
    );

  const s = data.stats;
  const gross = isManufacturer ? num(s.revenue) : num(s.spend);
  const monthlyTotal = data.monthly.reduce((sum, m) => sum + (isManufacturer ? num(m.revenue) : num(m.spend)), 0);
  const aov = orders.length ? gross / orders.length : 0;
  const paidOrders = orders.filter((o) => o.status === "delivered").length;
  const conversion = isManufacturer && (s.quotations ?? 0) > 0 ? Math.round(((s.wonQuotations ?? 0) / (s.quotations ?? 1)) * 100) : null;
  const gstCollected = orders.reduce((sum, o) => sum + o.items.reduce((t, i) => t + i.quantity * i.unitPrice * (i.gstRate / 100), 0), 0);

  return (
    <DashboardShell
      title={isManufacturer ? "Sales analytics" : "Purchase analytics"}
      subtitle="Real figures computed from orders, quotations and catalogue data in the database"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={isManufacturer ? "Gross sales" : "Gross spend"} value={money(gross)} delta={`${orders.length} orders analysed`} icon={<BadgeIndianRupee className="h-5 w-5" />} />
        <Stat label="Average order value" value={money(aov)} icon={<TrendingUp className="h-5 w-5" />} tone="gold" />
        <Stat label="GST component" value={money(gstCollected)} delta="Collected on invoices" icon={<BarChart3 className="h-5 w-5" />} tone="neutral" />
        <Stat
          label={conversion !== null ? "Quote conversion" : "Delivered orders"}
          value={conversion !== null ? `${conversion}%` : String(paidOrders)}
          delta={conversion !== null ? `${s.wonQuotations ?? 0} of ${s.quotations ?? 0} RFQs won` : `${orders.length} total`}
          icon={<Package className="h-5 w-5" />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <SectionTitle title={isManufacturer ? "Monthly revenue" : "Monthly spend"} subtitle={`Total across recorded months: ${money(monthlyTotal)}`} />
          <LineChart data={data.monthly.map((m) => ({ label: m.month, value: isManufacturer ? num(m.revenue) : num(m.spend) }))} color={isManufacturer ? "#18A875" : "#D6AD63"} prefix="₹" />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Order status mix" />
          <DonutChart data={data.ordersByStatus.map((o) => ({ label: o.status, value: o.count }))} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title={isManufacturer ? "Best selling products" : "Spend by category"} />
          {isManufacturer && data.topProducts?.length ? (
            <Table className="border-0">
              <THead><TR><TH>Product</TH><TH className="text-right">Units</TH><TH className="text-right">Revenue</TH><TH className="w-40">Share</TH></TR></THead>
              <tbody>
                {data.topProducts.map((p) => (
                  <TR key={p.name}>
                    <TD className="font-semibold text-ivory">{p.name}</TD>
                    <TD className="text-right">{p.units}</TD>
                    <TD className="text-right text-emerald">{money(p.revenue)}</TD>
                    <TD><ProgressBar value={p.revenue} max={Math.max(...data.topProducts!.map((x) => x.revenue))} label="" /></TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          ) : !isManufacturer && data.categorySpend?.length ? (
            <BarChart data={data.categorySpend.map((c) => ({ label: c.name.split(" ")[0], value: c.spend }))} color="#D6AD63" prefix="₹" height={190} />
          ) : (
            <EmptyState title="Not enough data" message="Analytics populate once orders move through the fulfilment pipeline." />
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle title={isManufacturer ? "Inventory risk" : "Order value distribution"} />
          {isManufacturer && data.lowStock?.length ? (
            <div className="space-y-3">
              {data.lowStock.map((p) => (
                <div key={p.name}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-semibold text-ivory">{p.name}</span>
                    <span className="text-danger">{p.stock} {p.unit}</span>
                  </div>
                  <div className="mt-1"><ProgressBar value={p.stock} max={Math.max(p.threshold * 2, 1)} tone={p.stock === 0 ? "danger" : "gold"} /></div>
                </div>
              ))}
            </div>
          ) : (
            <BarChart
              data={orders.slice(0, 8).map((o) => ({ label: o.orderNumber.slice(-4), value: num(o.total) }))}
              color="#18A875"
              prefix="₹"
              height={190}
            />
          )}
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <SectionTitle title="Order ledger" subtitle="Every order included in the figures above." />
        {orders.length === 0 ? (
          <EmptyState title="No orders recorded" />
        ) : (
          <Table className="border-0">
            <THead><TR><TH>Order</TH><TH>Date</TH><TH>Status</TH><TH className="text-right">Lines</TH><TH className="text-right">Value</TH></TR></THead>
            <tbody>
              {orders.map((o) => (
                <TR key={o.id}>
                  <TD className="font-semibold text-emerald">{o.orderNumber}</TD>
                  <TD className="text-xs">{new Date(o.createdAt).toLocaleDateString("en-IN")}</TD>
                  <TD className="capitalize">{o.status}</TD>
                  <TD className="text-right">{o.items.length}</TD>
                  <TD className="text-right font-semibold text-gold">{money(o.total)}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </DashboardShell>
  );
}
