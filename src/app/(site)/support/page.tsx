"use client";

import { useCallback, useEffect, useState } from "react";
import { Headset, MessageSquarePlus, Send } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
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
  StatusBadge,
  Textarea,
} from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

type ThreadMessage = { from: string; role: string; text: string; at: string };
type Ticket = {
  id: number;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  message: string;
  thread: ThreadMessage[];
  createdAt: string;
  updatedAt: string;
  owner?: { name: string; businessName: string | null; email: string; role: string } | null;
};

const CATEGORIES = ["order", "payment", "shipping", "billing", "product", "account", "general"];

export default function SupportPage() {
  const toast = useToast();
  const { user, loading: sessionLoading, start } = useSession();
  const [ticketState, setTicketState] = useState<{ userId: number; items: Ticket[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Ticket | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ subject: "", category: "order", priority: "medium", message: "" });
  const [reply, setReply] = useState("");

  useEffect(() => {
    start();
  }, [start]);

  const reload = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api<{ items: Ticket[] }>("/api/tickets");
      setTicketState({ userId: user.id, items: r.items });
    } catch (e) {
      setTicketState({ userId: user.id, items: [] });
      toast.error("Could not load tickets", e instanceof Error ? e.message : undefined);
    }
  }, [user, toast]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    api<{ items: Ticket[] }>("/api/tickets")
      .then((r) => {
        if (mounted) setTicketState({ userId: user.id, items: r.items });
      })
      .catch((e) => {
        if (mounted) {
          setTicketState({ userId: user.id, items: [] });
          toast.error("Could not load tickets", e instanceof Error ? e.message : undefined);
        }
      });
    return () => {
      mounted = false;
    };
  }, [user, toast]);

  const tickets = user && ticketState?.userId === user.id ? ticketState.items : [];
  const loading = Boolean(user) && ticketState?.userId !== user?.id;

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    if (form.subject.trim().length < 5) {
      toast.error("Subject too short", "Please enter at least 5 characters.");
      return;
    }
    if (form.message.trim().length < 15) {
      toast.error("Description too short", "Please describe the issue in at least 15 characters.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/tickets", {
        method: "POST",
        body: { ...form, subject: form.subject.trim(), message: form.message.trim() },
      });
      toast.success("Ticket raised", "The support desk has been notified and will respond here.");
      setForm({ subject: "", category: "order", priority: "medium", message: "" });
      setOpen(false);
      await reload();
    } catch (err) {
      toast.error("Could not raise ticket", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  async function sendReply(ticket: Ticket, status?: Ticket["status"]) {
    if (ticket.status === "closed") {
      toast.error("Ticket closed", "Closed tickets can no longer receive replies.");
      return;
    }
    const trimmed = reply.trim();
    const targetStatus =
      status === "resolved" && user?.role !== "admin" ? "closed" : status;
    const text =
      trimmed || (targetStatus === "closed" || targetStatus === "resolved" ? `Ticket marked ${targetStatus}.` : "");
    if (text.length < 2) {
      toast.error("Message too short", "Enter at least 2 characters.");
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ ticket: Ticket }>("/api/tickets", {
        method: "PATCH",
        body: { id: ticket.id, text, status: targetStatus },
      });
      setActive(res.ticket);
      setReply("");
      toast.success(targetStatus === "closed" ? "Ticket closed" : "Reply sent");
      await reload();
    } catch (err) {
      toast.error("Reply failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  if (sessionLoading) return <main className="mx-auto max-w-5xl px-4 py-16"><Loading label="Checking session…" /></main>;

  if (!user)
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState icon={<Headset className="h-8 w-8" />} title="Sign in to contact support"
          message="Raise billing, shipping or payment tickets and track replies from the platform team." />
      </main>
    );

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ivory">Support tickets</h1>
          <p className="mt-1 text-sm text-ivory-mute">
            {tickets.length} ticket{tickets.length === 1 ? "" : "s"} · administrators reply from the console.
          </p>
        </div>
        <Button onClick={() => setOpen(true)} icon={<MessageSquarePlus className="h-4 w-4" />}>Raise a ticket</Button>
      </div>

      {loading ? (
        <Loading label="Loading tickets…" />
      ) : tickets.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={<Headset className="h-8 w-8" />} title="No tickets yet" message="Facing an issue with an order, invoice or payment? Raise a ticket and the team will respond." />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {tickets.map((t) => (
            <Card key={t.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-emerald">{t.ticketNumber}</span>
                    <StatusBadge status={t.status} />
                    <Badge tone={t.priority === "high" ? "danger" : t.priority === "low" ? "neutral" : "warn"}>{t.priority}</Badge>
                    <Badge tone="neutral">{t.category}</Badge>
                  </div>
                  <p className="mt-1 font-display text-base font-semibold text-ivory">{t.subject}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-ivory-mute">{t.message}</p>
                  {t.owner && <p className="mt-1 text-[11px] text-ivory-mute">Raised by {t.owner.businessName ?? t.owner.name} ({t.owner.role})</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="text-[11px] text-ivory-mute">Updated {formatDateTime(t.updatedAt)}</span>
                  <Button size="sm" variant="outline" onClick={() => setActive(t)}>Open conversation</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Raise a support ticket" description="The platform team is notified immediately.">
        <form onSubmit={createTicket} className="space-y-4">
          <Field label="Subject" required>
            <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} minLength={5} required placeholder="Freight damage on order BB-2026-10004" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/^\w/, (x) => x.toUpperCase())}</option>)}
              </Select>
            </Field>
            <Field label="Priority" required>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
            </Field>
          </div>
          <Field label="Describe the issue" required>
            <Textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} minLength={15} required />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving} icon={<Send className="h-4 w-4" />}>Submit ticket</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(active)} onClose={() => setActive(null)} title={active ? `${active.ticketNumber} — ${active.subject}` : ""} size="lg"
        footer={active ? (
          <>
            <Button variant="ghost" onClick={() => setActive(null)}>Close dialog</Button>
            {active.status !== "closed" && (
              <>
                {!(user.role !== "admin" && active.status === "resolved") && (
                  <Button
                    variant="secondary"
                    loading={saving}
                    onClick={() => sendReply(active, user.role === "admin" ? "resolved" : "closed")}
                  >
                    {user.role === "admin" ? "Mark resolved" : "Close ticket"}
                  </Button>
                )}
                <Button loading={saving} disabled={reply.trim().length < 2} onClick={() => sendReply(active)}>
                  Send reply
                </Button>
              </>
            )}
          </>
        ) : undefined}>
        {active && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={active.status} />
              <Badge tone="neutral">{active.category}</Badge>
              <Badge tone={active.priority === "high" ? "danger" : "warn"}>{active.priority}</Badge>
            </div>
            <div className="space-y-3">
              {active.thread.map((m, i) => (
                <div key={i} className={`rounded-xl border p-3 ${m.role === "admin" ? "border-gold/30 bg-gold/5" : "border-graphite-3 bg-charcoal/40"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ivory">{m.from} <span className="text-ivory-mute">· {m.role}</span></p>
                    <span className="text-[11px] text-ivory-mute">{formatDateTime(m.at)}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-ivory-dim">{m.text}</p>
                </div>
              ))}
            </div>
            {active.status === "closed" ? (
              <p className="rounded-lg border border-graphite-3 bg-charcoal/50 px-3 py-2 text-xs text-ivory-mute">
                This ticket is closed. Raise a new support ticket if you need further assistance.
              </p>
            ) : (
              <Field label="Your reply" hint="Minimum 2 characters">
                <Textarea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Type your reply…" />
              </Field>
            )}
          </div>
        )}
      </Modal>
    </main>
  );
}
