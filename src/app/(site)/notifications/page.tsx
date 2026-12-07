"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, BellOff, CheckCheck, Trash2 } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import { Badge, Button, Card, EmptyState, Loading } from "@/components/ui";
import { timeAgo } from "@/lib/utils";

type Notification = { id: number; type: string; title: string; message: string; link: string | null; read: boolean; createdAt: string };

const TYPE_TONES: Record<string, "emerald" | "gold" | "warn" | "danger" | "neutral"> = {
  order: "emerald",
  payment: "gold",
  quote: "gold",
  stock: "warn",
  review: "neutral",
  support: "danger",
  product: "emerald",
  system: "neutral",
};

export default function NotificationsPage() {
  const toast = useToast();
  const { user, loading: sessionLoading, start } = useSession();
  const [state, setState] = useState<{
    userId: number;
    items: Notification[];
    unread: number;
  } | null>(null);

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api<{ items: Notification[]; unread: number }>("/api/notifications")
      .then((r) => {
        if (active) setState({ userId: user.id, items: r.items, unread: r.unread });
      })
      .catch((e) => {
        if (active) {
          setState({ userId: user.id, items: [], unread: 0 });
          toast.error("Could not load notifications", e instanceof Error ? e.message : undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [user, toast]);

  const items = user && state?.userId === user.id ? state.items : [];
  const unread = user && state?.userId === user.id ? state.unread : 0;
  const loading = Boolean(user) && state?.userId !== user?.id;

  async function markRead(id: number) {
    await api("/api/notifications", { method: "PATCH", body: { id } }).catch(() => undefined);
    setState((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
            unread: Math.max(0, prev.unread - 1),
          }
        : prev
    );
    window.dispatchEvent(new Event("bb:refresh-counts"));
  }

  async function markAll() {
    try {
      await api("/api/notifications", { method: "PATCH", body: { all: true } });
      setState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((n) => ({ ...n, read: true })),
              unread: 0,
            }
          : prev
      );
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.success("All notifications marked as read");
    } catch (e) {
      toast.error("Could not update", e instanceof Error ? e.message : undefined);
    }
  }

  async function clearAll() {
    try {
      await api("/api/notifications", { method: "DELETE" });
      setState((prev) => (prev ? { ...prev, items: [], unread: 0 } : prev));
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.info("Notification centre cleared");
    } catch (e) {
      toast.error("Could not clear", e instanceof Error ? e.message : undefined);
    }
  }

  if (sessionLoading) return <main className="mx-auto max-w-4xl px-4 py-16"><Loading label="Loading notifications…" /></main>;

  if (!user)
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState icon={<Bell className="h-8 w-8" />} title="Sign in to view notifications"
          action={<Link href="/login" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Sign in</Link>} />
      </main>
    );

  if (loading) return <main className="mx-auto max-w-4xl px-4 py-16"><Loading label="Loading notifications…" /></main>;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ivory">Notifications</h1>
          <p className="mt-1 text-sm text-ivory-mute">{unread} unread · orders, quotations, stock and platform alerts.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={markAll} disabled={unread === 0} icon={<CheckCheck className="h-4 w-4" />}>Mark all read</Button>
          <Button size="sm" variant="ghost" onClick={clearAll} disabled={items.length === 0} icon={<Trash2 className="h-4 w-4" />}>Clear</Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={<BellOff className="h-8 w-8" />} title="You are all caught up" message="New alerts appear here when orders, quotations or stock levels change." />
        </div>
      ) : (
        <div className="mt-6 space-y-2">
          {items.map((n) => (
            <Card key={n.id} className={`flex flex-wrap items-start gap-3 p-4 ${n.read ? "opacity-70" : "border-emerald/40"}`}>
              <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-graphite-3" : "bg-emerald"}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-bold text-ivory">{n.title}</p>
                  <Badge tone={TYPE_TONES[n.type] ?? "neutral"}>{n.type}</Badge>
                  <span className="text-[11px] text-ivory-mute">{timeAgo(n.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ivory-dim">{n.message}</p>
                {n.link && (
                  <Link href={n.link} onClick={() => !n.read && markRead(n.id)} className="mt-2 inline-block text-xs font-semibold text-emerald hover:underline">
                    Open →
                  </Link>
                )}
              </div>
              {!n.read && <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>Mark read</Button>}
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
