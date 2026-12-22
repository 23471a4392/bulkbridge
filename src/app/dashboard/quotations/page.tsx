"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Handshake, MessageSquare, Send, XCircle } from "lucide-react";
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
  Select,
  Stat,
  StatusBadge,
  Textarea,
} from "@/components/ui";
import { formatDateTime, money } from "@/lib/utils";

type Thread = Array<{ from: string; role: string; text: string; at: string; quote?: number | null }>;
type Quotation = {
  id: number;
  quoteNumber: string;
  productName: string | null;
  productId: number | null;
  quantity: number;
  targetPrice: number | null;
  quotedPrice: number | null;
  validityDays: number;
  message: string | null;
  status: string;
  thread: Thread;
  createdAt: string;
  updatedAt: string;
  totalValue: number | null;
  seller: { id: number; name: string; businessName: string | null } | null;
  buyer: { id: number; name: string; businessName: string | null; city: string | null } | null;
};

export default function QuotationsPage() {
  const toast = useToast();
  const { user } = useSession();
  const [quoteState, setQuoteState] = useState<{ key: string; items: Quotation[] } | null>(null);
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState<Quotation | null>(null);
  const [action, setAction] = useState<"quote" | "counter" | "reject" | null>(null);
  const [form, setForm] = useState({ price: "", message: "" });
  const [busy, setBusy] = useState(false);

  const isSeller = user?.role === "manufacturer";
  const fetchKey = user ? `${user.id}:${filter}` : null;

  const reload = useCallback(async () => {
    if (!user || !fetchKey) return;
    try {
      const res = await api<{ items: Quotation[] }>("/api/quotations", { params: { status: filter } });
      setQuoteState({ key: fetchKey, items: res.items });
    } catch (e) {
      setQuoteState({ key: fetchKey, items: [] });
      toast.error("Could not load quotations", e instanceof Error ? e.message : undefined);
    }
  }, [user, fetchKey, filter, toast]);

  useEffect(() => {
    if (!user || !fetchKey) return;
    let mounted = true;
    api<{ items: Quotation[] }>("/api/quotations", { params: { status: filter } })
      .then((res) => {
        if (mounted) setQuoteState({ key: fetchKey, items: res.items });
      })
      .catch((e) => {
        if (mounted) {
          setQuoteState({ key: fetchKey, items: [] });
          toast.error("Could not load quotations", e instanceof Error ? e.message : undefined);
        }
      });
    return () => {
      mounted = false;
    };
  }, [user, fetchKey, filter, toast]);

  const items = fetchKey && quoteState?.key === fetchKey ? quoteState.items : [];
  const loading = Boolean(fetchKey) && quoteState?.key !== fetchKey;

  async function run(
    nextAction: "quote" | "counter" | "reject" | "accept" | "cancel",
    targetQuote?: Quotation
  ) {
    const target = targetQuote ?? active;
    if (!target) return;
    const priceNum = Number(form.price);
    if ((nextAction === "quote" || nextAction === "counter") && (!Number.isFinite(priceNum) || priceNum <= 0)) {
      toast.error("Price required", "Enter a valid unit price greater than zero.");
      return;
    }
    const cleanMessage = form.message.trim();
    if (nextAction === "reject" && cleanMessage.length < 3) {
      toast.error("Reason required", "Explain why you are rejecting this quotation.");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ quotation: Quotation; order?: { id: number; orderNumber: string; total: number } }>(`/api/quotations/${target.id}`, {
        method: "PATCH",
        body: {
          action: nextAction,
          price: form.price.trim() && Number.isFinite(priceNum) && priceNum > 0 ? priceNum : undefined,
          message: cleanMessage || undefined,
        },
      });
      if (res.order) {
        toast.success("Order generated", `${res.order.orderNumber} created for ${money(res.order.total)}.`);
      } else {
        toast.success(`Quotation ${nextAction}d`, "The other party has been notified.");
      }
      setAction(null);
      setActive(null);
      setForm({ price: "", message: "" });
      await reload();
    } catch (e) {
      toast.error("Action failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  const open = items.filter((q) => ["requested", "quoted", "countered"].includes(q.status)).length;
  const won = items.filter((q) => q.status === "accepted").length;
  const pipeline = items.reduce((s, q) => s + (q.quotedPrice ? q.quotedPrice * q.quantity : 0), 0);

  return (
    <DashboardShell
      title="Quotation desk"
      subtitle={isSeller ? "Respond to RFQs, negotiate and convert into orders" : "Track your RFQs, counter offers and accepted quotes"}
      actions={
        <Select
          aria-label="Filter quotations by status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-9 w-44 text-xs"
        >
          <option value="">All statuses</option>
          {["requested", "quoted", "countered", "accepted", "rejected", "cancelled"].map((s) => <option key={s} value={s}>{s.replace(/^\w/, (c) => c.toUpperCase())}</option>)}
        </Select>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total quotations" value={items.length} icon={<Handshake className="h-5 w-5" aria-hidden="true" />} />
        <Stat label="Open negotiations" value={open} icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />} tone="gold" />
        <Stat label={isSeller ? "Converted" : "Accepted"} value={won} icon={<Send className="h-5 w-5" aria-hidden="true" />} />
        <Stat label="Quoted pipeline" value={money(pipeline)} delta="Qty × quoted price" icon={<Handshake className="h-5 w-5" aria-hidden="true" />} tone="neutral" />
      </div>

      {loading ? (
        <Loading label="Loading quotations…" />
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Handshake className="h-8 w-8" aria-hidden="true" />}
            title="No quotations yet"
            message={isSeller ? "Buyer RFQs will appear here as soon as they are raised against your catalogue." : "Raise an RFQ from any product page to start negotiating bulk pricing."}
            action={
              filter ? (
                <Button size="sm" variant="outline" onClick={() => setFilter("")}>Show all quotations</Button>
              ) : !isSeller ? (
                <Link href="/quotations"><Button>Request a quotation</Button></Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          {items.map((q) => (
            <Card key={q.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-emerald">{q.quoteNumber}</p>
                  <p className="mt-0.5 truncate font-semibold text-ivory">{q.productName ?? "Custom requirement"}</p>
                  <p className="text-[11px] text-ivory-mute">
                    {isSeller ? `From ${q.buyer?.businessName ?? q.buyer?.name ?? "—"}` : `Supplier ${q.seller?.businessName ?? q.seller?.name ?? "—"}`} · raised {formatDateTime(q.createdAt)}
                  </p>
                </div>
                <StatusBadge status={q.status} />
              </div>

              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-graphite-3 bg-charcoal/40 p-3 text-center">
                <div><dt className="text-[10px] tracking-wider text-ivory-mute uppercase">Quantity</dt><dd className="font-display text-sm font-bold text-ivory">{q.quantity.toLocaleString("en-IN")}</dd></div>
                <div><dt className="text-[10px] tracking-wider text-ivory-mute uppercase">Buyer target</dt><dd className="font-display text-sm font-bold text-gold">{q.targetPrice ? money(q.targetPrice) : "—"}</dd></div>
                <div><dt className="text-[10px] tracking-wider text-ivory-mute uppercase">Quoted</dt><dd className="font-display text-sm font-bold text-emerald">{q.quotedPrice ? money(q.quotedPrice) : "—"}</dd></div>
              </dl>

              {q.message && <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-ivory-dim">{q.message}</p>}

              {q.thread?.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-graphite-3 pt-3">
                  {q.thread.slice(-2).map((m, i) => (
                    <p key={i} className="text-[11px] text-ivory-mute">
                      <strong className="text-ivory-dim">{m.from}</strong>: {m.text}
                    </p>
                  ))}
                  {q.thread.length > 2 && <p className="text-[11px] text-gold">{q.thread.length - 2} earlier messages</p>}
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => { setActive(q); setAction(null); setForm({ price: String(q.quotedPrice ?? q.targetPrice ?? ""), message: "" }); }}>
                  Open thread
                </Button>

                {isSeller && ["requested", "countered", "quoted"].includes(q.status) && (
                  <Button size="sm" onClick={() => { setActive(q); setAction("quote"); setForm({ price: String(q.targetPrice ? Math.round(q.targetPrice * 1.04) : ""), message: "" }); }}>
                    {q.status === "quoted" ? "Revise quote" : "Submit quote"}
                  </Button>
                )}
                {!isSeller && ["quoted", "countered"].includes(q.status) && (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => { setActive(q); setAction("counter"); setForm({ price: String(q.targetPrice ?? Math.round((q.quotedPrice ?? 0) * 0.95)), message: "" }); }}>
                      Counter offer
                    </Button>
                    <Button
                      size="sm"
                      variant="gold"
                      disabled={busy || !q.quotedPrice || !q.productId}
                      onClick={() => {
                        setAction(null);
                        run("accept", q);
                      }}
                    >
                      Accept & create order
                    </Button>
                  </>
                )}
                {!["accepted", "rejected", "cancelled"].includes(q.status) && (
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => { setActive(q); setAction("reject"); setForm({ price: "", message: "" }); }} icon={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}>
                    Reject
                  </Button>
                )}
                {!isSeller && q.status === "requested" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setAction(null);
                      run("cancel", q);
                    }}
                  >
                    Withdraw
                  </Button>
                )}
                {!isSeller && q.status === "quoted" && !q.productId && (
                  <Badge tone="warn" className="ml-auto self-center">Custom RFQ — accept manually via cart</Badge>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(active)}
        onClose={() => { setActive(null); setAction(null); }}
        title={active ? `${active.quoteNumber} — negotiation thread` : ""}
        description={active?.productName ?? undefined}
        size="lg"
        footer={
          action ? (
            <>
              <Button variant="ghost" onClick={() => setAction(null)}>Back</Button>
              <Button loading={busy} onClick={() => run(action)}>{action === "quote" ? "Send quote" : action === "counter" ? "Send counter offer" : "Confirm rejection"}</Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => setActive(null)}>Close</Button>
          )
        }
      >
        {active && (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-4">
              <Meta label="Status" value={active.status} />
              <Meta label="Quantity" value={active.quantity.toLocaleString("en-IN")} />
              <Meta label="Buyer target" value={active.targetPrice ? money(active.targetPrice) : "—"} />
              <Meta label="Quoted" value={active.quotedPrice ? money(active.quotedPrice) : "—"} />
            </div>

            <div className="space-y-2">
              {active.thread.map((m, i) => (
                <div key={i} className={`rounded-xl border p-3 ${m.role === "admin" || m.role === "manufacturer" ? "border-emerald/25 bg-emerald/5" : "border-graphite-3 bg-charcoal/40"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ivory">{m.from} <span className="text-ivory-mute">· {m.role}</span></p>
                    <span className="text-[11px] text-ivory-mute">{formatDateTime(m.at)}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ivory-dim">{m.text}</p>
                  {m.quote ? <p className="mt-1 text-xs font-semibold text-gold">Proposed price: {money(m.quote)}</p> : null}
                </div>
              ))}
            </div>

            {action && (
              <Card className="p-4">
                {action !== "reject" && (
                  <Field label="Unit price" required>
                    <Input type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))} />
                  </Field>
                )}
                <Field label={action === "reject" ? "Reason" : "Message"} className="mt-3" required={action === "reject"}>
                  <Textarea rows={3} value={form.message} onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))} placeholder={action === "reject" ? "Explain the decision…" : "Add terms, lead time or credit conditions…"} />
                </Field>
              </Card>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-graphite-3 bg-charcoal/40 p-2.5">
      <p className="text-[10px] tracking-wider text-ivory-mute uppercase">{label}</p>
      <p className="mt-0.5 font-display text-sm font-bold capitalize text-ivory">{value}</p>
    </div>
  );
}
