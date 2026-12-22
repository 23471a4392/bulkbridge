"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileDown, PackageCheck, Send, Truck, XCircle } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import { DashboardShell } from "@/components/dashboard-shell";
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
  Stat,
  StatusBadge,
  Table,
  TD,
  TH,
  THead,
  TR,
  Textarea,
} from "@/components/ui";
import { formatDate, money } from "@/lib/utils";

type Item = { id: number; productName: string; quantity: number; unitPrice: number; lineTotal: number };
type Order = {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  total: number;
  createdAt: string;
  carrier: string | null;
  trackingNumber: string | null;
  buyer: { id: number; name: string; businessName: string | null; city: string | null; phone: string | null } | null;
  items: Item[];
};

const STATUSES = ["", "pending", "accepted", "processing", "shipped", "delivered", "rejected", "cancelled"];

export default function SupplierOrdersPage() {
  const toast = useToast();
  const { user } = useSession();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [revenue, setRevenue] = useState(0);
  const [pending, setPending] = useState(0);
  const [busy, setBusy] = useState<number | null>(null);
  const [shipOrder, setShipOrder] = useState<Order | null>(null);
  const [shipForm, setShipForm] = useState({ carrier: "BlueDart Surface", trackingNumber: "", expectedDelivery: "" });
  const [rejectOrder, setRejectOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ items: Order[]; pages: number; total: number; revenue: number; pendingCount: number }>("/api/orders", {
        params: { scope: "sell", status, q, page, limit: 10 },
      });
      setOrders(res.items);
      setPages(res.pages);
      setTotal(res.total);
      setRevenue(res.revenue);
      setPending(res.pendingCount);
    } catch (e) {
      toast.error("Could not load orders", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [status, q, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function act(order: Order, next: string, extra?: Record<string, unknown>) {
    const body: Record<string, unknown> = { status: next, ...extra };
    if (next === "shipped") {
      const carrier = String(body.carrier ?? "").trim();
      const trackingNumber = String(body.trackingNumber ?? "").trim();
      if (carrier.length < 2 || trackingNumber.length < 4) {
        toast.error("Tracking details required", "Enter a valid carrier and tracking number (at least 4 characters).");
        return;
      }
      body.carrier = carrier;
      body.trackingNumber = trackingNumber;
    }
    if (next === "rejected") {
      const reason = String(body.reason ?? "").trim();
      if (reason.length < 5) {
        toast.error("Rejection reason required", "Provide at least 5 characters explaining the rejection.");
        return;
      }
      body.reason = reason;
    }
    setBusy(order.id);
    try {
      await api(`/api/orders/${order.id}`, { method: "PATCH", body });
      toast.success(`Order ${next}`, `${order.orderNumber} updated and the buyer was notified.`);
      setShipOrder(null);
      setRejectOrder(null);
      load();
    } catch (e) {
      toast.error("Action failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  if (user && user.role !== "manufacturer" && user.role !== "admin")
    return (
      <DashboardShell title="Incoming orders">
        <EmptyState
          title="Buyer order tracking lives elsewhere"
          message="Retailers and wholesalers track their purchases on the orders page."
          action={<Link href="/orders"><Button>Open my orders</Button></Link>}
        />
      </DashboardShell>
    );

  return (
    <DashboardShell
      title="Incoming orders"
      subtitle="Accept, dispatch and complete purchase orders raised against your catalogue"
      actions={<Button size="sm" variant="outline" onClick={load}>Refresh</Button>}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Orders received" value={total} icon={<PackageCheck className="h-5 w-5" />} />
        <Stat label="Awaiting action" value={pending} delta="Pending acceptance" icon={<XCircle className="h-5 w-5" />} tone={pending ? "gold" : "emerald"} />
        <Stat label="Order book value" value={money(revenue)} icon={<Truck className="h-5 w-5" />} tone="gold" />
        <Stat label="Delivered" value={orders.filter((o) => o.status === "delivered").length} delta="On this page" icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>

      <Card className="mt-4 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
        <Input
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
        <Loading label="Loading incoming orders…" />
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Truck className="h-8 w-8" aria-hidden="true" />}
            title="No orders in this view"
            message="New purchase orders appear here the moment a buyer checks out."
            action={
              (q || status) ? (
                <Button size="sm" variant="outline" onClick={() => { setQ(""); setStatus(""); setPage(1); }}>
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((o) => (
            <Card key={o.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-graphite-3 bg-charcoal/40 px-4 py-3">
                <div className="min-w-0">
                  <Link href={`/orders/${o.id}`} className="font-display text-sm font-bold text-emerald hover:underline">{o.orderNumber}</Link>
                  <p className="text-[11px] text-ivory-mute">
                    {formatDate(o.createdAt)} · {o.buyer?.businessName ?? o.buyer?.name ?? "Buyer"} ({o.buyer?.city ?? "—"}) · {o.items.length} line(s)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={o.status} />
                  <StatusBadge status={o.paymentStatus} />
                  <Badge tone="neutral">{(o.paymentMethod ?? "—").toUpperCase()}</Badge>
                  <span className="font-display text-base font-bold text-gold">{money(o.total)}</span>
                </div>
              </div>

              <div className="p-4">
                <button type="button" onClick={() => setExpanded(expanded === o.id ? null : o.id)} className="text-xs font-semibold text-gold hover:underline">
                  {expanded === o.id ? "Hide line items" : `Show ${o.items.length} line item(s)`}
                </button>
                {expanded === o.id && (
                  <Table className="mt-3">
                    <THead><TR><TH>Product</TH><TH className="text-right">Qty</TH><TH className="text-right">Rate</TH><TH className="text-right">Line total</TH></TR></THead>
                    <tbody>
                      {o.items.map((i) => (
                        <TR key={i.id}>
                          <TD>{i.productName}</TD>
                          <TD className="text-right">{i.quantity}</TD>
                          <TD className="text-right">{money(i.unitPrice)}</TD>
                          <TD className="text-right font-semibold text-ivory">{money(i.lineTotal)}</TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => window.open(`/api/orders/${o.id}/invoice`, "_blank", "noopener,noreferrer")} icon={<FileDown className="h-3.5 w-3.5" aria-hidden="true" />}>Invoice</Button>

                  {o.status === "pending" && (
                    <>
                      <Button size="sm" loading={busy === o.id} onClick={() => act(o, "accepted")} icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>Accept order</Button>
                      <Button size="sm" variant="danger" onClick={() => { setRejectOrder(o); setRejectReason(""); }} icon={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}>Reject</Button>
                    </>
                  )}
                  {o.status === "accepted" && (
                    <>
                      <Button size="sm" variant="secondary" loading={busy === o.id} onClick={() => act(o, "processing")}>Mark processing</Button>
                      <Button size="sm" variant="gold" onClick={() => { setShipOrder(o); setShipForm({ carrier: "BlueDart Surface", trackingNumber: `BD${Math.floor(1000000 + Math.random() * 8999999)}IN`, expectedDelivery: "" }); }} icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}>Dispatch & ship</Button>
                    </>
                  )}
                  {o.status === "processing" && (
                    <Button size="sm" variant="gold" onClick={() => { setShipOrder(o); setShipForm({ carrier: "BlueDart Surface", trackingNumber: `BD${Math.floor(1000000 + Math.random() * 8999999)}IN`, expectedDelivery: "" }); }} icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}>Dispatch & ship</Button>
                  )}
                  {o.status === "shipped" && (
                    <Button size="sm" loading={busy === o.id} onClick={() => act(o, "delivered")} icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>Mark delivered</Button>
                  )}
                  {o.trackingNumber && <Badge tone="gold">{o.carrier} · {o.trackingNumber}</Badge>}
                </div>
              </div>
            </Card>
          ))}
          <Pagination page={page} pages={pages} onPage={setPage} />
        </div>
      )}

      <Modal
        open={Boolean(shipOrder)}
        onClose={() => setShipOrder(null)}
        title={`Dispatch ${shipOrder?.orderNumber ?? ""}`}
        description="A shipment record is created and the buyer receives tracking details."
        footer={
          <>
            <Button variant="ghost" onClick={() => setShipOrder(null)}>Cancel</Button>
            <Button
              loading={busy === shipOrder?.id}
              disabled={shipForm.trackingNumber.trim().length < 4 || shipForm.carrier.trim().length < 2}
              onClick={() => shipOrder && act(shipOrder, "shipped", { carrier: shipForm.carrier, trackingNumber: shipForm.trackingNumber, expectedDelivery: shipForm.expectedDelivery || undefined })}
              icon={<Truck className="h-4 w-4" aria-hidden="true" />}
            >
              Confirm dispatch
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Carrier" required>
            <Select value={shipForm.carrier} onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })}>
              {["BlueDart Surface", "Delhivery Cargo", "DTDC Freight", "Safexpress", "Gati KWE", "India Post"].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Tracking number" required>
            <Input value={shipForm.trackingNumber} onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })} placeholder="BD1234567IN" />
          </Field>
          <Field label="Expected delivery" className="sm:col-span-2">
            <Input type="date" value={shipForm.expectedDelivery} onChange={(e) => setShipForm({ ...shipForm, expectedDelivery: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(rejectOrder)}
        onClose={() => setRejectOrder(null)}
        title={`Reject ${rejectOrder?.orderNumber ?? ""}`}
        description="Stock is returned to your inventory and the buyer is notified with your reason."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectOrder(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={busy === rejectOrder?.id}
              disabled={rejectReason.trim().length < 5}
              onClick={() => rejectOrder && act(rejectOrder, "rejected", { reason: rejectReason })}
            >
              Reject order
            </Button>
          </>
        }
      >
        <Field label="Reason for rejection" required>
          <Textarea rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Insufficient stock for the requested quantity." />
        </Field>
      </Modal>
    </DashboardShell>
  );
}
