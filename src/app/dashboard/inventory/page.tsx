"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Save, Warehouse } from "lucide-react";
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
  Select,
  Stat,
  Table,
  TD,
  TH,
  THead,
  TR,
  Thumb,
} from "@/components/ui";
import { money } from "@/lib/utils";

type Product = {
  id: number;
  name: string;
  sku: string | null;
  imageUrl: string | null;
  unit: string;
  stock: number;
  lowStockThreshold: number;
  price: string | number;
  status: string;
  unitsSold: number;
};

export default function InventoryPage() {
  const toast = useToast();
  const { user } = useSession();
  const [invState, setInvState] = useState<{ userId: number; items: Product[] } | null>(null);
  const [filter, setFilter] = useState("all");
  const [drafts, setDrafts] = useState<Record<number, { stock: string; threshold: string }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const isAuthorized = user?.role === "manufacturer" || user?.role === "admin";

  const reload = useCallback(async () => {
    if (!user || !isAuthorized) return;
    try {
      const res = await api<{ items: Product[] }>("/api/products", { params: { scope: "seller", limit: 48 } });
      setInvState({ userId: user.id, items: res.items });
      setDrafts(
        Object.fromEntries(res.items.map((p) => [p.id, { stock: String(p.stock), threshold: String(p.lowStockThreshold) }]))
      );
    } catch (e) {
      setInvState({ userId: user.id, items: [] });
      toast.error("Could not load inventory", e instanceof Error ? e.message : undefined);
    }
  }, [user, isAuthorized, toast]);

  useEffect(() => {
    if (!user || !isAuthorized) return;
    let mounted = true;
    api<{ items: Product[] }>("/api/products", { params: { scope: "seller", limit: 48 } })
      .then((res) => {
        if (!mounted) return;
        setInvState({ userId: user.id, items: res.items });
        setDrafts(
          Object.fromEntries(res.items.map((p) => [p.id, { stock: String(p.stock), threshold: String(p.lowStockThreshold) }]))
        );
      })
      .catch((e) => {
        if (!mounted) return;
        setInvState({ userId: user.id, items: [] });
        toast.error("Could not load inventory", e instanceof Error ? e.message : undefined);
      });
    return () => {
      mounted = false;
    };
  }, [user, isAuthorized, toast]);

  const items = user && invState?.userId === user.id ? invState.items : [];
  const loading = Boolean(isAuthorized) && invState?.userId !== user?.id;

  async function saveStock(p: Product) {
    const draft = drafts[p.id];
    const stock = Number(draft?.stock);
    const threshold = Number(draft?.threshold);
    if (!Number.isInteger(stock) || stock < 0) return toast.error("Invalid stock", "Enter a whole non-negative number.");
    if (!Number.isInteger(threshold) || threshold < 0) return toast.error("Invalid threshold", "Enter a whole non-negative number.");
    setSavingId(p.id);
    try {
      await api("/api/products", {
        method: "PUT",
        body: {
          id: p.id,
          stock,
          lowStockThreshold: threshold,
        },
      });
      toast.success("Inventory updated", `${p.name}: ${stock} ${p.unit} on hand.`);
      await reload();
    } catch (e) {
      toast.error("Update failed", e instanceof Error ? e.message : undefined);
    } finally {
      setSavingId(null);
    }
  }

  const visible = items.filter((p) => {
    if (filter === "low") return p.stock <= p.lowStockThreshold;
    if (filter === "out") return p.stock === 0;
    if (filter === "healthy") return p.stock > p.lowStockThreshold;
    return true;
  });

  const totalUnits = items.reduce((s, p) => s + p.stock, 0);
  const stockValue = items.reduce((s, p) => s + p.stock * Number(p.price), 0);
  const lowCount = items.filter((p) => p.stock <= p.lowStockThreshold && p.stock > 0).length;
  const outCount = items.filter((p) => p.stock === 0).length;

  if (user && user.role !== "manufacturer" && user.role !== "admin")
    return (
      <DashboardShell title="Inventory management">
        <EmptyState icon={<Warehouse className="h-8 w-8" />} title="Manufacturer feature" message="Stock control is available to manufacturer accounts that publish a catalogue." />
      </DashboardShell>
    );

  return (
    <DashboardShell
      title="Inventory management"
      subtitle="Adjust stock levels and reorder thresholds in real time"
      actions={
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-9 w-44 text-xs">
          <option value="all">All products</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
          <option value="healthy">Healthy</option>
        </Select>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Units on hand" value={totalUnits.toLocaleString("en-IN")} icon={<Warehouse className="h-5 w-5" />} />
        <Stat label="Inventory value" value={money(stockValue)} icon={<Save className="h-5 w-5" />} tone="gold" />
        <Stat label="Low stock lines" value={lowCount} delta="At or below threshold" icon={<AlertTriangle className="h-5 w-5" />} tone={lowCount ? "danger" : "emerald"} />
        <Stat label="Out of stock" value={outCount} icon={<AlertTriangle className="h-5 w-5" />} tone={outCount ? "danger" : "neutral"} />
      </div>

      {loading ? (
        <Loading label="Loading inventory…" />
      ) : visible.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="Nothing to show" message="No products match this stock filter." />
        </div>
      ) : (
        <Card className="mt-6 overflow-hidden p-0">
          <Table className="rounded-none border-0">
            <THead>
              <TR>
                <TH>Product</TH>
                <TH>Status</TH>
                <TH className="text-right">Sold</TH>
                <TH className="w-32">Stock</TH>
                <TH className="w-32">Threshold</TH>
                <TH className="text-right">Action</TH>
              </TR>
            </THead>
            <tbody>
              {visible.map((p) => {
                const low = p.stock <= p.lowStockThreshold;
                return (
                  <TR key={p.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <Thumb src={p.imageUrl} alt={p.name} className="h-10 w-10 rounded-lg border border-graphite-3" />
                        <div className="min-w-0">
                          <p className="max-w-[16rem] truncate font-semibold text-ivory">{p.name}</p>
                          <p className="text-[11px] text-ivory-mute">{p.sku} · {money(Number(p.price))}/{p.unit}</p>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      {p.stock === 0 ? <Badge tone="danger">Out of stock</Badge> : low ? <Badge tone="warn">Low stock</Badge> : <Badge tone="emerald">In stock</Badge>}
                      {p.status !== "approved" && <Badge tone="neutral" className="ml-1">{p.status}</Badge>}
                    </TD>
                    <TD className="text-right">{p.unitsSold}</TD>
                    <TD>
                      <Input
                        type="number"
                        min={0}
                        value={drafts[p.id]?.stock ?? String(p.stock)}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { stock: e.target.value, threshold: prev[p.id]?.threshold ?? String(p.lowStockThreshold) },
                          }))
                        }
                        className="h-9 text-right"
                      />
                    </TD>
                    <TD>
                      <Input
                        type="number"
                        min={0}
                        value={drafts[p.id]?.threshold ?? String(p.lowStockThreshold)}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [p.id]: { stock: prev[p.id]?.stock ?? String(p.stock), threshold: e.target.value },
                          }))
                        }
                        className="h-9 text-right"
                      />
                    </TD>
                    <TD className="text-right">
                      <Button size="sm" loading={savingId === p.id} onClick={() => saveStock(p)} icon={<Save className="h-3.5 w-3.5" />}>
                        Save
                      </Button>
                    </TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        </Card>
      )}

      <Card className="mt-6 p-4">
        <Field label="How low-stock alerts work">
          <p className="text-xs leading-relaxed text-ivory-mute">
            When an order is accepted the stock is decremented immediately. If the remaining quantity
            falls to or below the threshold, the system writes a <strong className="text-ivory">low stock
            notification</strong> to your account and surfaces the product on your dashboard and in the
            administrator console.
          </p>
        </Field>
      </Card>
    </DashboardShell>
  );
}
