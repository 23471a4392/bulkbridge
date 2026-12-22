"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageSquareQuote, Send } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import { DashboardShell } from "@/components/dashboard-shell";
import { Button, Card, EmptyState, Field, Loading, Stat, StatusBadge, Textarea } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

type Inquiry = {
  id: number;
  subject: string;
  message: string;
  reply: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  product: { id: number; name: string; sku: string | null; imageUrl: string | null } | null;
  buyer: { id: number; name: string; businessName: string | null; email: string; phone: string | null } | null;
  seller: { id: number; name: string; businessName: string | null } | null;
};

export default function InquiriesPage() {
  const toast = useToast();
  const { user } = useSession();
  const [inquiryState, setInquiryState] = useState<{ userId: number; items: Inquiry[] } | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const isSeller = user?.role === "manufacturer" || user?.role === "admin";
  const scope = isSeller ? "received" : "sent";

  const reload = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api<{ items: Inquiry[] }>("/api/inquiries", { params: { scope } });
      setInquiryState({ userId: user.id, items: r.items });
      setReplies(Object.fromEntries(r.items.map((i) => [i.id, i.reply ?? ""])));
    } catch (e) {
      setInquiryState({ userId: user.id, items: [] });
      toast.error("Could not load inquiries", e instanceof Error ? e.message : undefined);
    }
  }, [user, scope, toast]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    api<{ items: Inquiry[] }>("/api/inquiries", { params: { scope } })
      .then((r) => {
        if (!mounted) return;
        setInquiryState({ userId: user.id, items: r.items });
        setReplies(Object.fromEntries(r.items.map((i) => [i.id, i.reply ?? ""])));
      })
      .catch((e) => {
        if (!mounted) return;
        setInquiryState({ userId: user.id, items: [] });
        toast.error("Could not load inquiries", e instanceof Error ? e.message : undefined);
      });
    return () => {
      mounted = false;
    };
  }, [user, scope, toast]);

  const items = user && inquiryState?.userId === user.id ? inquiryState.items : [];
  const loading = Boolean(user) && inquiryState?.userId !== user?.id;

  async function reply(inquiry: Inquiry, status: "answered" | "closed") {
    const text = (replies[inquiry.id] ?? "").trim();
    if (text.length < 3) {
      setReplyErrors((prev) => ({
        ...prev,
        [inquiry.id]: "Write at least 3 characters before sending.",
      }));
      return toast.error("Reply too short", "Write at least 3 characters.");
    }
    setReplyErrors((prev) => {
      if (!prev[inquiry.id]) return prev;
      const next = { ...prev };
      delete next[inquiry.id];
      return next;
    });
    setBusy(inquiry.id);
    try {
      await api("/api/inquiries", { method: "PATCH", body: { id: inquiry.id, reply: text, status } });
      toast.success(status === "closed" ? "Inquiry closed" : "Reply sent", "The buyer has been notified.");
      await reload();
    } catch (e) {
      toast.error("Reply failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  const openCount = items.filter((i) => i.status === "open").length;

  return (
    <DashboardShell
      title="Customer inquiries"
      subtitle={isSeller ? "Answer pre-sales questions from buyers" : "Questions you asked suppliers"}
      actions={<Button size="sm" variant="outline" onClick={reload}>Refresh</Button>}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total inquiries" value={items.length} icon={<MessageSquareQuote className="h-5 w-5" aria-hidden="true" />} />
        <Stat label="Awaiting reply" value={isSeller ? openCount : items.filter((i) => !i.reply).length} icon={<Send className="h-5 w-5" aria-hidden="true" />} tone="gold" />
        <Stat label="Closed" value={items.filter((i) => i.status === "closed").length} icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />} tone="neutral" />
      </div>

      {loading ? (
        <Loading label="Loading inquiries…" />
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<MessageSquareQuote className="h-8 w-8" aria-hidden="true" />}
            title="No inquiries yet"
            message={isSeller ? "Buyers can ask questions from any of your product pages." : "Use “Ask the supplier” on a product page to start a conversation."}
            action={!isSeller ? <Link href="/products"><Button>Browse products</Button></Link> : undefined}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {items.map((i) => (
            <Card key={i.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-sm font-bold text-ivory">{i.subject}</p>
                    <StatusBadge status={i.status} />
                    {i.product && (
                      <Link href={`/products/${i.product.id}`} className="text-[11px] text-emerald hover:underline">
                        {i.product.name}
                      </Link>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-ivory-mute">
                    {isSeller
                      ? [i.buyer?.businessName ?? i.buyer?.name ?? "Buyer", i.buyer?.email, i.buyer?.phone]
                          .filter(Boolean)
                          .join(" · ")
                      : `To ${i.seller?.businessName ?? i.seller?.name ?? "supplier"}`}{" "}
                    · {formatDateTime(i.createdAt)}
                  </p>
                </div>
              </div>

              <p className="mt-3 rounded-xl border border-graphite-3 bg-charcoal/40 p-3 text-sm leading-relaxed whitespace-pre-line text-ivory-dim">
                {i.message}
              </p>

              {i.reply && (
                <div className="mt-3 rounded-xl border border-emerald/30 bg-emerald/10 p-3">
                  <p className="text-[11px] font-semibold tracking-wider text-emerald uppercase">Supplier reply · {formatDateTime(i.updatedAt)}</p>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ivory-dim">{i.reply}</p>
                </div>
              )}

              {isSeller && i.status !== "closed" && (
                <div className="mt-3">
                  <Field label={i.reply ? "Update your reply" : "Write a reply"} error={replyErrors[i.id]}>
                    <Textarea
                      aria-label={`Reply to ${i.subject}`}
                      rows={3}
                      value={replies[i.id] ?? ""}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setReplies((prev) => ({ ...prev, [i.id]: nextVal }));
                        if (replyErrors[i.id] && nextVal.trim().length >= 3) {
                          setReplyErrors((prev) => {
                            const next = { ...prev };
                            delete next[i.id];
                            return next;
                          });
                        }
                      }}
                      placeholder="Lead time, sample policy, price break…"
                    />
                  </Field>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" loading={busy === i.id} onClick={() => reply(i, "answered")} icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}>Send reply</Button>
                    <Button size="sm" variant="ghost" loading={busy === i.id} onClick={() => reply(i, "closed")}>Reply & close</Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
