"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Copy,
  FileDown,
  MessageSquareQuote,
  PackageCheck,
  Printer,
  Truck,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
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
  StatusBadge,
  Table,
  TD,
  TH,
  THead,
  TR,
  Textarea,
  Thumb,
} from "@/components/ui";
import { carrierTrackingUrl, orderStepProgress } from "@/lib/order-timeline";
import { validatePaymentPayload, type PaymentMethod } from "@/lib/payment-validation";
import { formatDateTime, money, ORDER_FLOW } from "@/lib/utils";

type TimelineEvent = { status: string; label: string; at: string; by: string; note?: string };
type Detail = {
  order: {
    id: number;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string | null;
    paymentMode: string | null;
    paymentRef: string | null;
    subtotal: number;
    gstAmount: number;
    shippingCost: number;
    discount: number;
    total: number;
    shipName: string | null;
    shipPhone: string | null;
    shipLine1: string | null;
    shipCity: string | null;
    shipState: string | null;
    shipPostalCode: string | null;
    shipCountry: string | null;
    notes: string | null;
    carrier: string | null;
    trackingNumber: string | null;
    expectedDelivery: string | null;
    rejectionReason: string | null;
    createdAt: string;
    quotationId: number | null;
    timeline: TimelineEvent[];
  };
  side: "buyer" | "seller" | "admin";
  items: Array<{ id: number; productName: string; sku: string | null; imageUrl: string | null; quantity: number; unitPrice: number; gstRate: number; lineTotal: number; productId: number | null }>;
  buyer: { id: number; name: string; businessName: string | null; email: string; phone: string | null; gstin: string | null } | null;
  seller: { id: number; name: string; businessName: string | null; email: string; phone: string | null; gstin: string | null; address: string | null; city: string | null; state: string | null } | null;
  payments: Array<{ id: number; method: string; mode: string; amount: number; reference: string; detail: string | null; createdAt: string }>;
  shipments: Array<{ id: number; carrier: string; trackingNumber: string; status: string; eta: string | null; events: Array<{ at: string; label: string }> }>;
};

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const [orderState, setOrderState] = useState<{
    id: string;
    data: Detail | null;
    error: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewProduct, setReviewProduct] = useState<{ id: number; name: string } | null>(null);
  const [payForm, setPayForm] = useState<{
    method: PaymentMethod;
    upiId: string;
    cardNumber: string;
    cardName: string;
    cardExpiry: string;
    cardCvv: string;
    bank: string;
  }>({ method: "upi", upiId: "", cardNumber: "", cardName: "", cardExpiry: "", cardCvv: "", bank: "" });
  const [payError, setPayError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await api<Detail>(`/api/orders/${id}`);
      setOrderState({ id, data: res, error: null });
    } catch (e) {
      setOrderState({ id, data: null, error: e instanceof Error ? e.message : "Order unavailable" });
    }
  }, [id]);

  useEffect(() => {
    let mounted = true;
    api<Detail>(`/api/orders/${id}`)
      .then((res) => {
        if (mounted) setOrderState({ id, data: res, error: null });
      })
      .catch((e) => {
        if (mounted) setOrderState({ id, data: null, error: e instanceof Error ? e.message : "Order unavailable" });
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const loading = orderState?.id !== id;
  const data = orderState?.id === id ? orderState.data : null;
  const error = orderState?.id === id ? orderState.error : null;

  async function copyTracking(trackingNumber: string) {
    try {
      await navigator.clipboard?.writeText(trackingNumber);
      toast.success("Tracking copied", trackingNumber);
    } catch {
      toast.info("Tracking number", trackingNumber);
    }
  }

  async function patch(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      await api(`/api/orders/${id}`, { method: "PATCH", body });
      toast.success(success);
      await reload();
    } catch (e) {
      toast.error("Action failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    setPayError(null);
    const check = validatePaymentPayload(payForm);
    if (!check.ok) {
      setPayError(check.error);
      return;
    }
    setBusy(true);
    try {
      await api("/api/payments", { method: "POST", body: { orderId: Number(id), ...payForm } });
      toast.success("Payment successful", "The supplier has been notified that funds are settled.");
      setPayOpen(false);
      await reload();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Payment failed";
      setPayError(msg);
      toast.error("Payment failed", msg);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="mx-auto max-w-5xl px-4 py-16"><Loading label="Loading order…" /></main>;
  if (error || !data)
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState icon={<XCircle className="h-8 w-8" />} title="Order unavailable" message={error ?? undefined}
          action={<Link href="/orders" className="inline-flex h-10 items-center rounded-lg border border-graphite-3 px-5 text-sm font-semibold text-ivory-dim">Back to orders</Link>} />
      </main>
    );

  const { order, items, side } = data;
  const { stepIndex, percent, terminal, cancelledOrRejected } = orderStepProgress(order.status);

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-10 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs text-ivory-mute">
        <Link href="/orders" className="hover:text-emerald">My orders</Link>
        <span aria-hidden="true">/</span>
        <span className="text-ivory-dim">{order.orderNumber}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ivory">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-ivory-mute">Placed {formatDateTime(order.createdAt)} · Viewing as {side}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.status} />
          <StatusBadge status={order.paymentStatus} />
          <Button size="sm" variant="outline" onClick={() => window.open(`/api/orders/${order.id}/invoice`, "_blank", "noopener,noreferrer")} icon={<FileDown aria-hidden="true" className="h-4 w-4" />}>
            Download invoice
          </Button>
          <Button size="sm" variant="ghost" onClick={() => window.print()} icon={<Printer aria-hidden="true" className="h-4 w-4" />}>Print</Button>
        </div>
      </div>

      {/* ------------------------------ progress ------------------------------ */}
      <Card className="mt-6 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ivory">Order progress</h2>
          {!cancelledOrRejected && (
            <span
              role="progressbar"
              aria-label="Order fulfillment progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="rounded-full border border-emerald/40 bg-emerald/10 px-2.5 py-0.5 text-xs font-semibold text-emerald"
            >
              {percent}% complete
            </span>
          )}
        </div>
        {cancelledOrRejected ? (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
            This order is <strong>{order.status}</strong>.
            {order.rejectionReason ? ` Reason: ${order.rejectionReason}` : ""} Stock has been returned to the supplier
            {order.paymentStatus === "refunded" ? " and the payment marked refunded." : "."}
          </div>
        ) : (
          <ol className="mt-5 flex flex-wrap items-center gap-2">
            {ORDER_FLOW.map((step, i) => {
              const done = stepIndex >= i;
              return (
                <li key={step} className="flex flex-1 items-center gap-2">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-bold ${done ? "border-emerald bg-emerald text-charcoal" : "border-graphite-3 bg-graphite-2 text-ivory-mute"}`}>
                    {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className={`text-xs font-semibold capitalize ${done ? "text-ivory" : "text-ivory-mute"}`}>{step}</span>
                  {i < ORDER_FLOW.length - 1 && <span className={`h-px flex-1 ${stepIndex > i ? "bg-emerald" : "bg-graphite-3"}`} />}
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-6 grid gap-2 border-t border-graphite-3 pt-4">
          {[...order.timeline].reverse().map((t, i) => (
            <div key={`${t.status}-${i}`} className="flex items-start gap-3 text-xs">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald" />
              <span className="w-40 shrink-0 text-ivory-mute">{formatDateTime(t.at)}</span>
              <span className="font-semibold text-ivory">{t.label}</span>
              <span className="ml-auto text-ivory-mute">by {t.by}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden p-0">
            <div className="border-b border-graphite-3 bg-charcoal/40 px-4 py-3">
              <h2 className="font-display text-sm font-bold text-ivory">Items ({items.length})</h2>
            </div>
            <Table className="rounded-none border-0">
              <THead>
                <TR><TH>Product</TH><TH className="text-right">Qty</TH><TH className="text-right">Rate</TH><TH className="text-right">GST</TH><TH className="text-right">Total</TH></TR>
              </THead>
              <tbody>
                {items.map((i) => (
                  <TR key={i.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <Thumb src={i.imageUrl} alt={i.productName} className="h-11 w-11 rounded-lg border border-graphite-3" />
                        <div>
                          {i.productId ? (
                            <Link href={`/products/${i.productId}`} className="text-sm font-semibold text-ivory hover:text-emerald">{i.productName}</Link>
                          ) : (
                            <span className="text-sm font-semibold text-ivory">{i.productName}</span>
                          )}
                          <p className="text-[11px] text-ivory-mute">{i.sku}</p>
                        </div>
                      </div>
                    </TD>
                    <TD className="text-right">{i.quantity}</TD>
                    <TD className="text-right">{money(i.unitPrice)}</TD>
                    <TD className="text-right">{i.gstRate}%</TD>
                    <TD className="text-right font-semibold text-ivory">{money(i.lineTotal)}</TD>
                  </TR>
                ))}
              </tbody>
            </Table>
            <div className="space-y-1.5 border-t border-graphite-3 bg-charcoal/30 p-4 text-sm">
              <Row label="Taxable value" value={money(order.subtotal)} />
              <Row label="GST" value={money(order.gstAmount)} />
              <Row label="Freight & handling" value={order.shippingCost === 0 ? "FREE" : money(order.shippingCost)} />
              {order.discount > 0 && <Row label="Discount" value={`- ${money(order.discount)}`} />}
              <div className="mt-2 flex items-center justify-between border-t border-graphite-3 pt-2">
                <span className="font-display text-sm font-bold text-ivory">Grand total</span>
                <span className="font-display text-xl font-extrabold text-gold">{money(order.total)}</span>
              </div>
            </div>
          </Card>

          {data.shipments.length > 0 && (
            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
                <Truck aria-hidden="true" className="h-4 w-4 text-emerald" /> Shipment tracking
              </h2>
              {data.shipments.map((s) => {
                const trackUrl = carrierTrackingUrl(s.carrier, s.trackingNumber);
                return (
                <div key={s.id} className="mt-4 rounded-xl border border-graphite-3 bg-charcoal/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ivory">{s.carrier} · {s.trackingNumber}</p>
                      <button
                        type="button"
                        onClick={() => copyTracking(s.trackingNumber)}
                        className="inline-flex items-center gap-1 rounded-md border border-graphite-3 px-2 py-0.5 text-[11px] text-ivory-dim transition hover:border-emerald hover:text-emerald"
                        aria-label={`Copy tracking number ${s.trackingNumber}`}
                      >
                        <Copy aria-hidden="true" className="h-3 w-3" /> Copy
                      </button>
                      {trackUrl && (
                        <a
                          href={trackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-emerald/40 bg-emerald/10 px-2 py-0.5 text-[11px] font-medium text-emerald transition hover:bg-emerald/20"
                        >
                          Track with {s.carrier} ↗
                        </a>
                      )}
                    </div>
                    <StatusBadge status={s.status} label={s.status.replace(/_/g, " ")} />
                  </div>
                  <p className="mt-1 text-xs text-ivory-mute">Expected delivery {formatDateTime(s.eta)}</p>
                  <ul className="mt-3 space-y-1.5 text-xs">
                    {s.events.map((ev, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-ivory-mute">{formatDateTime(ev.at)}</span>
                        <span className="text-ivory-dim">{ev.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                );
              })}
            </Card>
          )}

          {order.status === "delivered" && side === "buyer" && (
            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory">
                <MessageSquareQuote className="h-4 w-4 text-gold" /> Rate your supplier
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {items.filter((i) => i.productId).map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => { setReviewProduct({ id: i.productId as number, name: i.productName }); setReviewOpen(true); }}
                    className="flex items-center gap-3 rounded-xl border border-graphite-3 bg-charcoal/40 p-3 text-left transition hover:border-emerald/50"
                  >
                    <Thumb src={i.imageUrl} alt={i.productName} className="h-10 w-10 rounded-lg border border-graphite-3" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-ivory">{i.productName}</span>
                      <span className="block text-[11px] text-emerald">Write a review →</span>
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-display text-base font-bold text-ivory">Payment</h2>
            <div className="mt-3 space-y-1.5 text-sm">
              <Row label="Status" value={order.paymentStatus.toUpperCase()} />
              <Row label="Method" value={(order.paymentMethod ?? "—").toUpperCase()} />
              <Row label="Mode" value={order.paymentMode ?? "—"} />
              <Row label="Reference" value={order.paymentRef ?? "—"} />
            </div>
            {order.paymentStatus === "unpaid" && side === "buyer" && !terminal && (
              <Button className="mt-4 w-full" onClick={() => setPayOpen(true)} icon={<Banknote className="h-4 w-4" />}>
                Pay {money(order.total)} now
              </Button>
            )}
            {data.payments.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-graphite-3 pt-3 text-xs text-ivory-mute">
                {data.payments.map((p) => (
                  <li key={p.id}>
                    <span className="font-semibold text-ivory">{money(p.amount)}</span> via {p.method.toUpperCase()} · {p.reference}
                    <p>{p.detail}</p>
                    <p>{formatDateTime(p.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-base font-bold text-ivory">Shipping address</h2>
            <p className="mt-2 text-sm text-ivory-dim">{order.shipName}</p>
            <p className="text-xs text-ivory-mute">{order.shipPhone}</p>
            <p className="mt-2 text-xs leading-relaxed text-ivory-mute">
              {order.shipLine1}<br />{order.shipCity}, {order.shipState} {order.shipPostalCode}<br />{order.shipCountry}
            </p>
            {order.notes && <p className="mt-3 rounded-lg border border-graphite-3 bg-charcoal/40 p-2 text-xs text-ivory-dim">Note: {order.notes}</p>}
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-base font-bold text-ivory">{side === "buyer" ? "Supplier" : "Buyer"}</h2>
            {(() => {
              const party = side === "buyer" ? data.seller : data.buyer;
              if (!party) return <p className="mt-2 text-xs text-ivory-mute">Unavailable</p>;
              return (
                <div className="mt-2 space-y-1 text-xs text-ivory-mute">
                  <p className="text-sm font-semibold text-ivory">{party.businessName ?? party.name}</p>
                  <p>{party.email}</p>
                  <p>{party.phone}</p>
                  {party.gstin && <p>GSTIN: {party.gstin}</p>}
                  {"address" in party && typeof party.address === "string" && (
                    <p>{party.address}</p>
                  )}
                  {side === "buyer" && data.seller && (
                    <Link href={`/manufacturers/${data.seller.id}`} className="inline-block pt-1 font-semibold text-emerald hover:underline">
                      View supplier profile →
                    </Link>
                  )}
                </div>
              );
            })()}
          </Card>

          {!terminal && (
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-ivory">Actions</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {side === "buyer" && ["pending", "accepted"].includes(order.status) && (
                  <Button variant="danger" size="sm" loading={busy} onClick={() => patch({ status: "cancelled", reason: "Cancelled by buyer" }, "Order cancelled")}>
                    Cancel order
                  </Button>
                )}
                {side === "seller" && order.status === "pending" && (
                  <>
                    <Button size="sm" loading={busy} onClick={() => patch({ status: "accepted" }, "Order accepted")} icon={<PackageCheck className="h-4 w-4" />}>
                      Accept order
                    </Button>
                    <Button variant="danger" size="sm" loading={busy} onClick={() => patch({ status: "rejected", reason: "Unable to fulfil at this price" }, "Order rejected")}>
                      Reject
                    </Button>
                  </>
                )}
                {side === "seller" && order.status === "accepted" && (
                  <Button size="sm" variant="secondary" loading={busy} onClick={() => patch({ status: "processing" }, "Marked as processing")}>
                    Mark processing
                  </Button>
                )}
              </div>
              {side === "buyer" && order.quotationId && (
                <p className="mt-3 text-[11px] text-ivory-mute">This order was generated from an accepted quotation.</p>
              )}
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={payOpen}
        onClose={() => {
          setPayError(null);
          setPayOpen(false);
        }}
        title={`Pay ${money(order.total)}`}
        description="Simulated gateway — validate your instrument then confirm."
      >
        <div className="space-y-4">
          <Field label="Payment method">
            <Select
              value={payForm.method}
              onChange={(e) => {
                setPayError(null);
                setPayForm({ ...payForm, method: e.target.value as PaymentMethod });
              }}
            >
              {(["upi", "card", "netbanking", "wallet"] as const).map((m) => (
                <option key={m} value={m}>{m.toUpperCase()}</option>
              ))}
            </Select>
          </Field>
          {payForm.method === "upi" && <Field label="UPI ID" required><Input value={payForm.upiId} onChange={(e) => setPayForm({ ...payForm, upiId: e.target.value })} placeholder="business@okbank" /></Field>}
          {payForm.method === "card" && (
            <>
              <Field label="Card number" required><Input value={payForm.cardNumber} onChange={(e) => setPayForm({ ...payForm, cardNumber: e.target.value })} /></Field>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Name" required><Input value={payForm.cardName} onChange={(e) => setPayForm({ ...payForm, cardName: e.target.value })} /></Field>
                <Field label="Expiry" required><Input value={payForm.cardExpiry} onChange={(e) => setPayForm({ ...payForm, cardExpiry: e.target.value })} placeholder="09/29" /></Field>
                <Field label="CVV" required><Input type="password" value={payForm.cardCvv} onChange={(e) => setPayForm({ ...payForm, cardCvv: e.target.value })} maxLength={4} /></Field>
              </div>
            </>
          )}
          {payForm.method === "netbanking" && (
            <Field label="Bank" required>
              <Select value={payForm.bank} onChange={(e) => setPayForm({ ...payForm, bank: e.target.value })}>
                <option value="">Select bank</option>
                {["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra"].map((b) => <option key={b} value={b}>{b}</option>)}
              </Select>
            </Field>
          )}
          {payError && (
            <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger">
              {payError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPayOpen(false)}>Cancel</Button>
            <Button loading={busy} onClick={pay}>Confirm payment</Button>
          </div>
        </div>
      </Modal>

      <ReviewOrderModal
        open={reviewOpen}
        product={reviewProduct}
        onClose={() => setReviewOpen(false)}
        onDone={() => toast.success("Review published", "Thank you for rating this supplier.")}
      />
    </main>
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

function ReviewOrderModal({ open, product, onClose, onDone }: { open: boolean; product: { id: number; name: string } | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ rating: 5, title: "", comment: "" });
  const [saving, setSaving] = useState(false);

  if (!product) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/reviews", { method: "POST", body: { productId: product!.id, ...form } });
      onDone();
      onClose();
    } catch (err) {
      toast.error("Review not saved", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Review ${product.name}`} description="Only delivered orders can be reviewed.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Rating" required>
          <div className="flex items-center gap-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setForm({ ...form, rating: n })}
                className={`grid h-10 w-10 place-items-center rounded-lg border font-display font-bold transition ${n <= form.rating ? "border-gold bg-gold/15 text-gold" : "border-graphite-3 text-ivory-mute"}`}>
                {n}
              </button>
            ))}
            <Stars value={form.rating} size={16} />
          </div>
        </Field>
        <Field label="Headline" required><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} minLength={3} required /></Field>
        <Field label="Your experience" required><Textarea rows={4} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} minLength={10} required /></Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Publish review</Button>
        </div>
      </form>
    </Modal>
  );
}


