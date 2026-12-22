"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Boxes, ImagePlus, Pencil, Plus, Save, Trash2, X } from "lucide-react";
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
  StatusBadge,
  Table,
  TD,
  TH,
  THead,
  TR,
  Textarea,
  Thumb,
} from "@/components/ui";
import { money } from "@/lib/utils";

type Category = { id: number; name: string };
type Tier = { minQty: number | string; price: string };
type Product = {
  id: number;
  name: string;
  sku: string | null;
  categoryId: number | null;
  description: string | null;
  imageUrl: string | null;
  unit: string;
  moq: number;
  price: string | number;
  mrp: string | number | null;
  gstRate: string | number;
  stock: number;
  lowStockThreshold: number;
  status: string;
  moderationNote: string | null;
  ratingAvg: string | number;
  ratingCount: number;
  unitsSold: number;
  createdAt: string;
};

const EMPTY_FORM = {
  id: 0,
  name: "",
  sku: "",
  categoryId: "",
  description: "",
  unit: "pcs",
  moq: "10",
  price: "",
  mrp: "",
  gstRate: "18",
  stock: "0",
  lowStockThreshold: "10",
  imageUrl: "",
};

export default function ProductsDashboard() {
  const toast = useToast();
  const { user } = useSession();
  const [items, setItems] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ items: Product[]; pages: number; total: number }>("/api/products", {
        params: { scope: "seller", status, q, page, limit: 10 },
      });
      setItems(res.items);
      setPages(res.pages);
      setTotal(res.total);
    } catch (e) {
      toast.error("Could not load products", e instanceof Error ? e.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [status, q, page, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    api<{ items: Category[] }>("/api/categories").then((r) => setCategories(r.items)).catch(() => undefined);
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const edit = sp.get("edit");
    if (edit) {
      api<{ product: Product & { tiers?: Tier[] }; tiers: Tier[] }>(`/api/products/${edit}`)
        .then((res) => openEdit(res.product as unknown as Product))
        .catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreate() {
    setForm(EMPTY_FORM);
    setTiers([]);
    setErrors({});
    setOpen(true);
  }

  async function openEdit(p: Product) {
    try {
      const res = await api<{ product: Product; tiers: Tier[] }>(`/api/products/${p.id}`);
      const prod = res.product;
      setForm({
        id: prod.id,
        name: prod.name,
        sku: prod.sku ?? "",
        categoryId: String(prod.categoryId ?? ""),
        description: prod.description ?? "",
        unit: prod.unit,
        moq: String(prod.moq),
        price: String(prod.price),
        mrp: prod.mrp ? String(prod.mrp) : "",
        gstRate: String(prod.gstRate),
        stock: String(prod.stock),
        lowStockThreshold: String(prod.lowStockThreshold),
        imageUrl: prod.imageUrl ?? "",
      });
      setTiers(res.tiers.map((t) => ({ minQty: Number(t.minQty), price: String(t.price) })));
      setErrors({});
      setOpen(true);
    } catch (e) {
      toast.error("Could not open product", e instanceof Error ? e.message : undefined);
    }
  }

  function validate() {
    const e: Record<string, string> = {};
    const moqNum = Number(form.moq);
    const priceNum = Number(form.price);
    if (form.name.trim().length < 3) e.name = "Product name must be at least 3 characters";
    if (form.sku.trim().length < 3) e.sku = "SKU is required";
    if (!form.categoryId) e.categoryId = "Select a category";
    if (form.description.trim().length < 20) e.description = "Description must be at least 20 characters";
    if (!(moqNum > 0)) e.moq = "MOQ must be greater than zero";
    if (!(priceNum > 0)) e.price = "Wholesale price must be greater than zero";
    if (form.mrp && Number(form.mrp) <= priceNum) e.mrp = "MRP should exceed the wholesale price";
    if (Number(form.stock) < 0 || !Number.isFinite(Number(form.stock))) e.stock = "Stock cannot be negative";
    if (Number(form.lowStockThreshold) < 0 || !Number.isFinite(Number(form.lowStockThreshold))) {
      e.lowStockThreshold = "Low-stock threshold cannot be negative";
    }
    if (Number(form.gstRate) < 0 || Number(form.gstRate) > 40) e.gstRate = "GST rate must be 0–40%";

    const activeTiers = tiers.filter(
      (t) => String(t.minQty).trim() !== "" || String(t.price).trim() !== ""
    );
    const seenQtys = new Set<number>();
    for (const t of activeTiers) {
      const qty = Number(t.minQty);
      const tierPrice = Number(t.price);
      if (!Number.isInteger(qty) || qty <= 0) {
        e.tiers = "Each slab needs a whole minimum quantity.";
        break;
      }
      if (moqNum > 0 && qty <= moqNum) {
        e.tiers = `Discount slab quantity (${qty}) must exceed the MOQ (${moqNum}).`;
        break;
      }
      if (!(tierPrice > 0) || (priceNum > 0 && tierPrice >= priceNum)) {
        e.tiers = "Discount slab price must be positive and lower than the base wholesale price.";
        break;
      }
      if (seenQtys.has(qty)) {
        e.tiers = `Duplicate discount slab quantity (${qty}).`;
        break;
      }
      seenQtys.add(qty);
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const cleanName = form.name.trim();
    const payload = {
      name: cleanName,
      sku: form.sku.trim(),
      categoryId: Number(form.categoryId),
      description: form.description.trim(),
      unit: form.unit.trim() || "pcs",
      moq: Number(form.moq),
      price: Number(form.price),
      mrp: form.mrp ? Number(form.mrp) : null,
      gstRate: Number(form.gstRate),
      stock: Number(form.stock),
      lowStockThreshold: Number(form.lowStockThreshold || 0),
      imageUrl: form.imageUrl.trim(),
      tiers: tiers
        .filter((t) => Number(t.minQty) > 0 && Number(t.price) > 0)
        .map((t) => ({ minQty: Number(t.minQty), price: Number(t.price) }))
        .sort((a, b) => a.minQty - b.minQty),
    };
    try {
      if (form.id) {
        await api("/api/products", { method: "PUT", body: { ...payload, id: form.id } });
        toast.success("Product updated", `${cleanName} has been saved.`);
      } else {
        await api("/api/products", { method: "POST", body: payload });
        toast.success("Product submitted", "It is queued for administrator approval before going live.");
      }
      setOpen(false);
      load();
    } catch (err) {
      toast.error("Save failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
      setForm((f) => ({ ...f, imageUrl: res.url }));
      toast.success("Image uploaded", "The image is stored with the product record.");
    } catch (e) {
      toast.error("Upload failed", e instanceof Error ? e.message : undefined);
    } finally {
      setUploading(false);
    }
  }

  async function remove(p: Product) {
    try {
      await api(`/api/products/${p.id}`, { method: "DELETE" });
      toast.info("Product deleted", `${p.name} was removed from your catalogue.`);
      setConfirmDelete(null);
      load();
    } catch (e) {
      toast.error("Delete failed", e instanceof Error ? e.message : undefined);
    }
  }

  async function toggleArchive(p: Product) {
    const next = p.status === "archived" ? "approved" : "archived";
    try {
      await api("/api/products", { method: "PATCH", body: { ids: [p.id], status: next } });
      toast.success(next === "archived" ? "Product archived" : "Product restored");
      load();
    } catch (e) {
      toast.error("Status change failed", e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <DashboardShell
      title="Product catalogue"
      subtitle={`${total} product${total === 1 ? "" : "s"} · create, edit, price and publish`}
      actions={<Button size="sm" onClick={openCreate} icon={<Plus className="h-4 w-4" />}>New product</Button>}
    >
      {user?.role !== "manufacturer" && user?.role !== "admin" && (
        <Card className="mb-4 border-warn/40 bg-warn/10 p-4 text-sm text-warn">
          Product publishing is available to manufacturer accounts. You are signed in as{" "}
          <strong>{user?.role}</strong> — <Link href="/products" className="underline">browse the marketplace</Link> instead.
        </Card>
      )}

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
        <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search your catalogue by name or SKU" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending approval</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
        </Select>
      </Card>

      {loading ? (
        <Loading label="Loading your catalogue…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-8 w-8" />}
          title="No products yet"
          message="Publish your first wholesale listing with MOQ, tier pricing, GST rate and stock levels. New products go to the admin approval queue."
          action={<Button onClick={openCreate} icon={<Plus className="h-4 w-4" />}>Create product</Button>}
        />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Product</TH>
                <TH>Category</TH>
                <TH className="text-right">Price</TH>
                <TH className="text-right">MOQ</TH>
                <TH className="text-right">Stock</TH>
                <TH className="text-right">Sold</TH>
                <TH>Status</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <tbody>
              {items.map((p) => (
                <TR key={p.id}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <Thumb src={p.imageUrl} alt={p.name} className="h-11 w-11 rounded-lg border border-graphite-3" />
                      <div className="min-w-0">
                        <Link href={`/products/${p.id}`} className="block max-w-[18rem] truncate font-semibold text-ivory hover:text-emerald">{p.name}</Link>
                        <span className="text-[11px] text-ivory-mute">{p.sku} · GST {Number(p.gstRate)}%</span>
                        {p.moderationNote && <span className="block text-[11px] text-warn">{p.moderationNote}</span>}
                      </div>
                    </div>
                  </TD>
                  <TD className="text-xs">{categories.find((c) => c.id === p.categoryId)?.name ?? "—"}</TD>
                  <TD className="text-right font-semibold text-emerald">{money(Number(p.price))}<span className="block text-[10px] text-ivory-mute">/{p.unit}</span></TD>
                  <TD className="text-right">{p.moq}</TD>
                  <TD className="text-right">
                    <span className={p.stock <= p.lowStockThreshold ? "font-semibold text-danger" : "text-ivory-dim"}>{p.stock.toLocaleString("en-IN")}</span>
                    {p.stock <= p.lowStockThreshold && <Badge tone="danger" className="ml-1">Low</Badge>}
                  </TD>
                  <TD className="text-right">{p.unitsSold}</TD>
                  <TD><StatusBadge status={p.status} /></TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(p)} icon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => toggleArchive(p)}>{p.status === "archived" ? "Restore" : "Archive"}</Button>
                      <Button size="sm" variant="ghost" className="text-danger" onClick={() => setConfirmDelete(p)} icon={<Trash2 className="h-3.5 w-3.5" />}>Delete</Button>
                    </div>
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pages={pages} onPage={setPage} />
        </>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Edit product" : "Create a wholesale listing"}
        description="All fields are validated on the server before being written to the database."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => (document.getElementById("product-form") as HTMLFormElement | null)?.requestSubmit()} loading={saving} icon={<Save className="h-4 w-4" />}>
              {form.id ? "Save changes" : "Submit for approval"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product name" required error={errors.name}>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nextron 10W TWS Earbuds Pro" />
            </Field>
            <Field label="SKU" required error={errors.sku}>
              <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} placeholder="NX-AUD-101" />
            </Field>
            <Field label="Category" required error={errors.categoryId}>
              <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Select a category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Selling unit" required>
              <Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                {["pcs", "box", "carton", "set", "kg", "litre", "metre", "dozen", "pallet"].map((u) => <option key={u} value={u}>{u}</option>)}
              </Select>
            </Field>
          </div>

          <Field label="Description" required error={errors.description} hint="Specifications, packaging, certifications and lead time.">
            <Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={`Wholesale price / ${form.unit}`} required error={errors.price}>
              <Input type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label="MRP (optional)" error={errors.mrp}>
              <Input type="number" min={0} step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
            </Field>
            <Field label="GST rate %" required error={errors.gstRate}>
              <Select value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })}>
                {["0", "5", "12", "18", "28"].map((g) => <option key={g} value={g}>{g}%</option>)}
              </Select>
            </Field>
            <Field label="Minimum order quantity" required error={errors.moq}>
              <Input type="number" min={1} value={form.moq} onChange={(e) => setForm({ ...form, moq: e.target.value })} />
            </Field>
            <Field label="Stock on hand" required error={errors.stock}>
              <Input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </Field>
            <Field label="Low-stock threshold" hint="Triggers a notification at this level.">
              <Input type="number" min={0} value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} />
            </Field>
          </div>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-sm font-bold text-ivory">Product image</p>
                <p className="text-[11px] text-ivory-mute">JPG, PNG or WEBP up to 2 MB. Stored with the product record.</p>
              </div>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-graphite-3 px-3 text-xs font-semibold text-ivory-dim transition hover:border-emerald hover:text-emerald">
                <ImagePlus className="h-4 w-4" />
                {uploading ? "Uploading…" : "Upload image"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {form.imageUrl ? (
                <div className="relative">
                  <Thumb src={form.imageUrl} alt="Product preview" className="h-24 w-24 rounded-lg border border-graphite-3" />
                  <button type="button" onClick={() => setForm({ ...form, imageUrl: "" })} className="absolute -top-2 -right-2 grid h-6 w-6 place-items-center rounded-full bg-danger text-ivory" aria-label="Remove image">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="grid h-24 w-24 place-items-center rounded-lg border border-dashed border-graphite-3 text-[10px] text-ivory-mute">No image</div>
              )}
              <div className="min-w-0 flex-1">
                <Field label="Or paste an image URL">
                  <Input value={form.imageUrl.startsWith("data:") ? "" : form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" />
                </Field>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-sm font-bold text-ivory">Bulk discount slabs</p>
                <p className="text-[11px] text-ivory-mute">Buyers automatically get the best price for their quantity.</p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => setTiers([...tiers, { minQty: "", price: "" }])} icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}>Add slab</Button>
            </div>
            {errors.tiers && <p role="alert" className="mt-2 text-xs text-danger">{errors.tiers}</p>}
            {tiers.length === 0 ? (
              <p className="mt-3 text-xs text-ivory-mute">No slabs — the base wholesale price applies at every quantity.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {tiers.map((t, i) => (
                  <div key={i} className="flex flex-wrap items-end gap-2">
                    <Field label={`Quantity ${i + 1} +`} className="w-32">
                      <Input type="number" min={1} value={t.minQty} onChange={(e) => setTiers(tiers.map((x, xi) => (xi === i ? { ...x, minQty: e.target.value } : x)))} />
                    </Field>
                    <Field label="Unit price" className="w-36">
                      <Input type="number" min={0} step="0.01" value={t.price} onChange={(e) => setTiers(tiers.map((x, xi) => (xi === i ? { ...x, price: e.target.value } : x)))} />
                    </Field>
                    <Button type="button" size="sm" variant="ghost" className="text-danger" onClick={() => setTiers(tiers.filter((_, xi) => xi !== i))} icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}>Remove</Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete this product?"
        description="This permanently removes the listing, its price slabs and marketplace visibility."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Keep product</Button>
            <Button variant="danger" onClick={() => confirmDelete && remove(confirmDelete)}>Delete permanently</Button>
          </>
        }
      >
        <p className="text-sm text-ivory-dim">
          <strong className="text-ivory">{confirmDelete?.name}</strong> ({confirmDelete?.sku}) will be deleted. Order
          history referencing it is preserved for invoicing.
        </p>
      </Modal>
    </DashboardShell>
  );
}
