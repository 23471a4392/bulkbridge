"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FileDown, Package, RefreshCw, Truck } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Loading,
  Pagination,
  Select,
  StatusBadge,
  Table,
  TD,
  TH,
  THead,
  TR,
  Thumb,
} from "@/components/ui";
import { formatDate, money } from "@/lib/utils";

type OrderItem = { id: number; productName: string; quantity: number; productId: number | null; imageUrl: string | null; unitPrice: number };
type Order = {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  createdAt: string;
  trackingNumber: string | null;
  carrier: string | null;
  items: OrderItem[];
  seller: { id: number; businessName: string | null; name: string } | null;
};

const STATUSES = ["", "pending", "accepted", "processing", "shipped", "delivered", "rejected", "cancelled"];

export default function OrdersPage() {
  const toast = useToast();
  const { user, loading: sessionLoading, start } = useSession();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    start();
  }, [start]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api<{ items: Order[]; pages: number; total: number }>("/api/orders", {
        params: { scope: "buy", status, q: q.trim(), page, limit: 10 },
      });
      setOrders(res.items);
      setPages(res.pages);
      setTotal(res.total);
    } catch (e) {
      toast.error("Could not load orders", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [user, status, q, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function reorder(order: Order) {
    setBusy(order.id);
    try {
      const items = order.items
        .filter((i) => i.productId)
        .map((i) => ({ productId: i.productId as number, quantity: i.quantity }));
      if (!items.length) throw new Error("This order has no re-orderable products.");
      for (const item of items) {
        await api("/api/cart", { method: "POST", body: item });
      }
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.success("Added back to cart", `${items.length} line(s) from ${order.orderNumber} are ready to check out again.`);
    } catch (e) {
      toast.error("Reorder failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  if (sessionLoading) return <main className="mx-auto max-w-[1400px] px-4 py-16"><Loading label="Checking session…" /></main>;

  if (!user)
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          icon={<Truck className="h-8 w-8" />}
          title="Sign in to track orders"
          message="Order history, tracking and invoices are tied to your business account."
          action={<Link href="/login?next=/orders" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Sign in</Link>}
        />
      </main>
    );

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ivory">My orders</h1>
          <p className="mt-1 text-sm text-ivory-mute">{total} orders placed with BULKBRIDGE suppliers.</p>
        </div>
        <Link href="/products" className="text-sm font-semibold text-emerald hover:underline">Continue sourcing →</Link>
      </div>

      <Card className="mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
        <Input
          type="search"
          aria-label="Search orders by order number"
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder="Search by order number"
        />
        <Select
          aria-label="Filter orders by status"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
        >
          {STATUSES.map((s) => <option key={s} value={s}>{s ? s.replace(/^\w/, (c) => c.toUpperCase()) : "All statuses"}</option>)}
        </Select>
      </Card>

      {loading ? (
        <Loading label="Loading orders…" />
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Package aria-hidden="true" className="h-8 w-8" />}
            title="No orders found"
            message={status || q ? "Try clearing the filters." : "Once you check out, your orders and tracking appear here."}
            action={
              status || q ? (
                <Button variant="outline" onClick={() => { setQ(""); setStatus(""); setPage(1); }}>
                  Reset filters
                </Button>
              ) : (
                <Link href="/products" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Browse products</Link>
              )
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((o) => (
            <Card key={o.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-graphite-3 bg-charcoal/40 px-4 py-3">
                <div>
                  <Link href={`/orders/${o.id}`} className="font-display text-sm font-bold text-emerald hover:underline">{o.orderNumber}</Link>
                  <p className="text-[11px] text-ivory-mute">
                    Placed {formatDate(o.createdAt)} · {o.seller?.businessName ?? o.seller?.name ?? "Supplier"}
                    {o.trackingNumber ? ` · ${o.carrier} ${o.trackingNumber}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={o.status} />
                  <StatusBadge status={o.paymentStatus} />
                  <span className="font-display text-base font-bold text-gold">{money(o.total)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex min-w-0 flex-1 flex-wrap gap-3">
                  {o.items.slice(0, 3).map((i) => (
                    <div key={i.id} className="flex items-center gap-2">
                      <Thumb src={i.imageUrl} alt={i.productName} className="h-12 w-12 rounded-lg border border-graphite-3" />
                      <div className="min-w-0">
                        <p className="max-w-[14rem] truncate text-xs font-semibold text-ivory">{i.productName}</p>
                        <p className="text-[11px] text-ivory-mute">{i.quantity} × {money(i.unitPrice)}</p>
                      </div>
                    </div>
                  ))}
                  {o.items.length > 3 && <Badge tone="neutral">+{o.items.length - 3} more</Badge>}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(`/api/orders/${o.id}/invoice`, "_blank", "noopener,noreferrer")}
                    icon={<FileDown aria-hidden="true" className="h-4 w-4" />}
                  >
                    Invoice
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === o.id}
                    onClick={() => reorder(o)}
                    icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />}
                  >
                    Reorder
                  </Button>
                  <Link href={`/orders/${o.id}`} className="inline-flex h-8 items-center rounded-lg bg-emerald px-3 text-xs font-bold text-charcoal hover:bg-emerald-dark hover:text-ivory">
                    Track order
                  </Link>
                </div>
              </div>
            </Card>
          ))}
          <Pagination page={page} pages={pages} onPage={setPage} />
        </div>
      )}
    </main>
  );
}
