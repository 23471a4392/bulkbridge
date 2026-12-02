"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Handshake, Send } from "lucide-react";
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
  Select,
  StatusBadge,
  Table,
  TD,
  TH,
  THead,
  TR,
  Textarea,
} from "@/components/ui";
import { formatDate, money } from "@/lib/utils";

type Supplier = { id: number; businessName: string | null; name: string; city: string | null; state: string | null; productCount: number };
type Product = { id: number; name: string; sku: string | null; price: number; moq: number; unit: string; sellerId: number };
type Quotation = {
  id: number;
  quoteNumber: string;
  productName: string | null;
  quantity: number;
  targetPrice: number | null;
  quotedPrice: number | null;
  status: string;
  createdAt: string;
  seller: { businessName: string | null; name: string } | null;
};

export default function QuotationsPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, loading: sessionLoading, start } = useSession();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [mine, setMine] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    sellerId: "",
    productId: "",
    quantity: "",
    targetPrice: "",
    validityDays: "15",
    message: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [sup, prods] = await Promise.all([
          api<{ items: Supplier[] }>("/api/suppliers"),
          api<{ items: Array<Product & { seller: { id: number } }> }>("/api/products?limit=48"),
        ]);
        setSuppliers(sup.items);
        setProducts(
          prods.items.map((p) => ({ id: p.id, name: p.name, sku: p.sku, price: p.price, moq: p.moq, unit: p.unit, sellerId: p.seller?.id ?? 0 }))
        );
      } catch {
        setSuppliers([]);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!user || user.role === "manufacturer" || user.role === "admin") return;
    api<{ items: Quotation[] }>("/api/quotations")
      .then((r) => setMine(r.items))
      .catch(() => setMine([]));
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!user) {
      toast.info("Sign in required", "Buyers must sign in to request quotations.");
      router.push("/login?next=/quotations");
      return;
    }
    if (!form.sellerId) return setError("Select a supplier");
    if (!form.productId && !form.message.trim()) return setError("Choose a product or describe your requirement");
    if (!Number(form.quantity)) return setError("Enter the quantity you need");

    setSaving(true);
    try {
      await api("/api/quotations", {
        method: "POST",
        body: {
          sellerId: Number(form.sellerId),
          productId: form.productId ? Number(form.productId) : undefined,
          quantity: Number(form.quantity),
          targetPrice: form.targetPrice ? Number(form.targetPrice) : undefined,
          validityDays: Number(form.validityDays),
          message: form.message,
        },
      });
      toast.success("Quotation request sent", "The supplier has been notified and can respond from their dashboard.");
      setForm({ sellerId: "", productId: "", quantity: "", targetPrice: "", validityDays: "15", message: "" });
      const res = await api<{ items: Quotation[] }>("/api/quotations");
      setMine(res.items);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send request";
      setError(message);
      toast.error("Request failed", message);
    } finally {
      setSaving(false);
    }
  }

  const supplierProducts = products.filter((p) => String(p.sellerId) === form.sellerId);

  if (sessionLoading || loading) return <main className="mx-auto max-w-[1400px] px-4 py-16"><Loading label="Loading suppliers…" /></main>;

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ivory">Request for quotation</h1>
          <p className="mt-2 max-w-2xl text-sm text-ivory-dim">
            Negotiate volume pricing directly with manufacturers. Suppliers respond with a quoted
            price, you can counter, and accepting a quotation generates a real purchase order.
          </p>
        </div>
        {user && user.role !== "manufacturer" && user.role !== "admin" && (
          <Link href="/dashboard/quotations" className="text-sm font-semibold text-emerald hover:underline">
            Open my quotation desk →
          </Link>
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald/15 text-emerald"><Handshake className="h-5 w-5" /></span>
            <div>
              <h2 className="font-display text-lg font-bold text-ivory">New RFQ</h2>
              <p className="text-xs text-ivory-mute">All fields marked with * are required.</p>
            </div>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="Supplier" required>
              <Select value={form.sellerId} onChange={(e) => setForm({ ...form, sellerId: e.target.value, productId: "" })}>
                <option value="">Select a verified manufacturer</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.businessName ?? s.name} — {s.city}, {s.state} ({s.productCount} products)
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Product" hint={form.sellerId ? undefined : "Choose a supplier first to see their catalogue."}>
              <Select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} disabled={!form.sellerId}>
                <option value="">Custom requirement (describe below)</option>
                {supplierProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {money(p.price)}/{p.unit} · MOQ {p.moq}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Quantity" required>
                <Input type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="5000" />
              </Field>
              <Field label="Target price / unit">
                <Input type="number" min={0} step="0.01" value={form.targetPrice} onChange={(e) => setForm({ ...form, targetPrice: e.target.value })} placeholder="Optional" />
              </Field>
              <Field label="Validity">
                <Select value={form.validityDays} onChange={(e) => setForm({ ...form, validityDays: e.target.value })}>
                  {[7, 15, 30, 60].map((d) => <option key={d} value={d}>{d} days</option>)}
                </Select>
              </Field>
            </div>

            <Field label="Requirement details" required>
              <Textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Delivery schedule, packaging, certifications, credit terms…" />
            </Field>

            {error && <p className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger">{error}</p>}

            <Button type="submit" size="lg" className="w-full" loading={saving} icon={<Send className="h-4 w-4" />}>
              Send quotation request
            </Button>
          </form>
        </Card>

        <div>
          <h2 className="font-display text-lg font-bold text-ivory">My quotation requests</h2>
          {!user ? (
            <EmptyState
              title="Sign in to track negotiations"
              message="Retailers and wholesalers can request quotes, counter prices and convert accepted quotes into orders."
              action={<Link href="/login?next=/quotations" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Sign in</Link>}
            />
          ) : user.role === "manufacturer" || user.role === "admin" ? (
            <EmptyState
              title="Supplier view"
              message="Sign in with a wholesaler or retailer account to raise RFQs. Manufacturers answer requests from their dashboard."
              action={<Link href="/dashboard/quotations" className="inline-flex h-10 items-center rounded-lg border border-graphite-3 px-5 text-sm font-semibold text-ivory-dim">Open quotation desk</Link>}
            />
          ) : mine.length === 0 ? (
            <EmptyState title="No requests yet" message="Your RFQs and their negotiation history will appear here." />
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-graphite-3">
              <Table className="rounded-none border-0">
                <THead>
                  <TR>
                    <TH>Quote</TH>
                    <TH>Supplier</TH>
                    <TH>Qty</TH>
                    <TH>Target</TH>
                    <TH>Quoted</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <tbody>
                  {mine.map((q) => (
                    <TR key={q.id}>
                      <TD>
                        <Link href="/dashboard/quotations" className="font-semibold text-emerald hover:underline">{q.quoteNumber}</Link>
                        <p className="text-[11px] text-ivory-mute">{formatDate(q.createdAt)}</p>
                      </TD>
                      <TD className="max-w-[12rem] truncate">{q.seller?.businessName ?? q.seller?.name ?? "—"}</TD>
                      <TD>{q.quantity.toLocaleString("en-IN")}</TD>
                      <TD>{q.targetPrice ? money(q.targetPrice) : "—"}</TD>
                      <TD className="font-semibold text-gold">{q.quotedPrice ? money(q.quotedPrice) : "—"}</TD>
                      <TD><StatusBadge status={q.status} /></TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </div>
          )}

          <Card className="mt-6 p-5">
            <h3 className="font-display text-sm font-bold text-ivory">How negotiation works</h3>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-ivory-mute">
              <li><Badge tone="gold">1</Badge> You send an RFQ with quantity and target price.</li>
              <li><Badge tone="gold">2</Badge> The manufacturer responds with a quoted unit price.</li>
              <li><Badge tone="gold">3</Badge> You can counter; every message is stored on the quotation thread.</li>
              <li><Badge tone="gold">4</Badge> Accepting a priced quotation generates a real order and decrements supplier stock.</li>
            </ol>
          </Card>
        </div>
      </div>
    </main>
  );
}
