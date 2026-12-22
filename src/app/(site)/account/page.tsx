"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  CreditCard,
  Heart,
  MapPin,
  MessageSquareQuote,
  ShieldAlert,
  Star,
  Trash2,
  UserCog,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { setSessionUser, useSession } from "@/lib/session-store";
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
  Tabs,
  Textarea,
  Thumb,
} from "@/components/ui";
import { formatDate, money } from "@/lib/utils";
import { isSafeWebsiteUrl, isValidGstin, normalizeGstin } from "@/lib/validators";

type Address = { id: number; label: string; name: string; phone: string; line1: string; line2: string | null; city: string; state: string; postalCode: string; country: string; isDefault: boolean };
type WishlistItem = { id: number; product: { id: number; name: string; imageUrl: string | null; price: number; moq: number; unit: string; stock: number; status: string }; seller: { businessName: string | null; name: string } | null };
type Review = { id: number; rating: number; title: string | null; comment: string | null; createdAt: string; product: { id: number; name: string } | null };
type Inquiry = { id: number; subject: string; message: string; reply: string | null; status: string; createdAt: string; product: { name: string } | null; seller: { businessName: string | null; name: string } | null };
type Payment = { id: number; method: string; mode: string; amount: number; reference: string; status: string; createdAt: string; orderNumber: string; detail: string | null };

const EMPTY_ADDRESS = { label: "Office", name: "", phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "India", isDefault: false };

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: sessionLoading, refresh, start } = useSession();
  const [tabOverride, setTabOverride] = useState<string | null>(null);

  useEffect(() => {
    start();
  }, [start]);

  const tab = tabOverride ?? searchParams.get("tab") ?? "profile";

  function changeTab(next: string) {
    setTabOverride(next);
    router.replace(`/account?tab=${next}`, { scroll: false });
  }

  if (sessionLoading) return <main className="mx-auto max-w-5xl px-4 py-16"><Loading label="Loading your account…" /></main>;
  if (!user) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState title="Sign in required" message="Your profile, addresses and wishlist are stored against your account."
          action={<Link href="/login?next=/account" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Sign in</Link>} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 lg:px-8">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald font-display text-lg font-extrabold text-charcoal">
          {(user.businessName ?? user.name).slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold text-ivory">{user.businessName ?? user.name}</h1>
          <p className="text-sm text-ivory-mute">{user.name} · {user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="neutral">{user.role}</Badge>
          <StatusBadge status={user.verificationStatus} />
          {user.suspended && <Badge tone="danger">Suspended</Badge>}
        </div>
      </div>

      <div className="mt-6">
        <Tabs
          active={tab}
          onChange={changeTab}
          tabs={[
            { key: "profile", label: "Profile" },
            { key: "verification", label: "Business verification" },
            { key: "addresses", label: "Addresses" },
            { key: "wishlist", label: "Wishlist" },
            { key: "reviews", label: "My reviews" },
            { key: "inquiries", label: "Inquiries" },
            { key: "payments", label: "Payments" },
          ]}
        />
      </div>

      <div className="mt-6">
        {tab === "profile" && <ProfileTab onSaved={refresh} />}
        {tab === "verification" && <VerificationTab />}
        {tab === "addresses" && <AddressesTab />}
        {tab === "wishlist" && <WishlistTab />}
        {tab === "reviews" && <ReviewsTab />}
        {tab === "inquiries" && <InquiriesTab />}
        {tab === "payments" && <PaymentsTab />}
      </div>
    </main>
  );
}

function ProfileTab({ onSaved }: { onSaved: () => void }) {
  const toast = useToast();
  const { user } = useSession();
  const [form, setForm] = useState({
    name: user?.name ?? "", businessName: user?.businessName ?? "", phone: user?.phone ?? "",
    website: user?.website ?? "", bio: user?.bio ?? "", address: user?.address ?? "",
    city: user?.city ?? "", state: user?.state ?? "", postalCode: user?.postalCode ?? "",
    country: user?.country ?? "India", gstin: user?.gstin ?? "",
  });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = {
      name: form.name.trim(),
      businessName: form.businessName.trim(),
      phone: form.phone.trim(),
      website: form.website.trim(),
      bio: form.bio.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim() || "India",
      gstin: normalizeGstin(form.gstin),
    };
    if (cleaned.name.length < 2) {
      return setError("Contact person name must be at least 2 characters.");
    }
    if (cleaned.website && !isSafeWebsiteUrl(cleaned.website)) {
      return setError("Website must be a valid http:// or https:// URL.");
    }
    if (cleaned.gstin && !isValidGstin(cleaned.gstin)) {
      return setError("GSTIN must be exactly 15 alphanumeric characters.");
    }
    if (cleaned.postalCode && !/^[0-9]{5,10}$/.test(cleaned.postalCode)) {
      return setError("Postal code must contain 5 to 10 digits.");
    }
    setSaving(true);
    try {
      const res = await api<{ user: typeof user }>("/api/auth/profile", { method: "POST", body: cleaned });
      setSessionUser(res.user);
      onSaved();
      toast.success("Profile updated", "Your business details are saved.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Update failed";
      setError(message);
      toast.error("Update failed", message);
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (passwords.newPassword.length < 8 || !/[A-Z]/.test(passwords.newPassword) || !/[0-9]/.test(passwords.newPassword)) {
      setError("New password must be at least 8 characters with one capital letter and one number.");
      return;
    }
    if (passwords.newPassword !== passwords.confirm) {
      setError("New passwords do not match");
      return;
    }
    setChangingPassword(true);
    try {
      await api("/api/auth/profile", {
        method: "POST",
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      });
      toast.success("Password changed", "Use your new password the next time you sign in.");
      setPasswords({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Password change failed";
      setError(message);
      toast.error("Password change failed", message);
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory"><UserCog aria-hidden="true" className="h-4 w-4 text-emerald" /> Business profile</h2>
        <form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Contact person" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Business name"><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></Field>
          <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Website"><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" /></Field>
          <Field label="GSTIN"><Input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: normalizeGstin(e.target.value) })} maxLength={15} /></Field>
          <Field label="Postal code"><Input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></Field>
          <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          <Field label="State"><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></Field>
          <Field label="Registered address" className="sm:col-span-2"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label="About the business" className="sm:col-span-2"><Textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></Field>
          {error && <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2"><Button type="submit" loading={saving}>Save profile</Button></div>
        </form>
      </Card>

      <Card className="h-fit p-5">
        <h2 className="font-display text-base font-bold text-ivory">Change password</h2>
        <form onSubmit={changePassword} className="mt-4 space-y-3">
          <Field label="Current password" required><Input type="password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} required /></Field>
          <Field label="New password" required hint="Minimum 8 characters, one capital letter and one number"><Input type="password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} minLength={8} required /></Field>
          <Field label="Confirm new password" required><Input type="password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} required /></Field>
          <Button type="submit" variant="secondary" className="w-full" loading={changingPassword}>Update password</Button>
        </form>
        <div className="mt-5 rounded-xl border border-graphite-3 bg-charcoal/40 p-3 text-xs text-ivory-mute">
          <p className="font-semibold text-ivory">Account</p>
          <p className="mt-1">Role: {user?.role}</p>
          <p>Member since: {user ? formatDate(user.createdAt) : "—"}</p>
          <p>Email: {user?.email}</p>
        </div>
      </Card>
    </div>
  );
}

function VerificationTab() {
  const toast = useToast();
  const { user, refresh } = useSession();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ gstin: user?.gstin ?? "", businessName: user?.businessName ?? "", phone: user?.phone ?? "", address: user?.address ?? "", city: user?.city ?? "", state: user?.state ?? "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = {
      gstin: normalizeGstin(form.gstin),
      businessName: form.businessName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
    };
    if (!isValidGstin(cleaned.gstin)) {
      toast.error("Invalid GSTIN", "GSTIN must be exactly 15 alphanumeric characters.");
      return;
    }
    if (cleaned.businessName.length < 2) {
      toast.error("Business name required", "Enter your registered business name.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/auth/profile", { method: "POST", body: { ...cleaned, submitVerification: true } });
      await refresh();
      toast.success("Submitted for verification", "An administrator will review your business details.");
    } catch (err) {
      toast.error("Submission failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ivory"><BadgeCheck className="h-4 w-4 text-emerald" /> Business verification</h2>
      <p className="mt-2 text-sm text-ivory-dim">
        Manufacturers must be verified before products go live in the marketplace. Wholesalers are
        verified before bulk purchase limits are lifted. Retailers are auto-verified at registration.
      </p>

      <div className="mt-4 rounded-xl border border-graphite-3 bg-charcoal/40 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={user?.verificationStatus ?? "pending"} />
          {user?.verificationNote && <span className="text-xs text-ivory-mute">{user.verificationNote}</span>}
        </div>
        {user?.verificationStatus === "rejected" && (
          <p className="mt-3 flex items-start gap-2 text-xs text-danger"><ShieldAlert className="h-4 w-4 shrink-0" /> Update your details below and resubmit for review.</p>
        )}
      </div>

      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Registered business name" required><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required /></Field>
        <Field label="GSTIN" required hint="15 alphanumeric characters"><Input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} maxLength={15} required /></Field>
        <Field label="Phone" required><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></Field>
        <Field label="City" required><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required /></Field>
        <Field label="State" required><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required /></Field>
        <Field label="Registered address"><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        <div className="sm:col-span-2">
          <Button type="submit" loading={saving} disabled={user?.verificationStatus === "verified"}>
            {user?.verificationStatus === "verified" ? "Already verified" : "Submit for verification"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AddressesTab() {
  const toast = useToast();
  const [items, setItems] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [form, setForm] = useState(EMPTY_ADDRESS);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    try {
      const r = await api<{ items: Address[] }>("/api/addresses");
      setItems(r.items);
    } catch (e) {
      toast.error("Could not load addresses", e instanceof Error ? e.message : undefined);
    }
  }, [toast]);

  useEffect(() => {
    let mounted = true;
    api<{ items: Address[] }>("/api/addresses")
      .then((r) => {
        if (mounted) setItems(r.items);
      })
      .catch((e) => {
        if (mounted) toast.error("Could not load addresses", e instanceof Error ? e.message : undefined);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [toast]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_ADDRESS);
    setOpen(true);
  }
  function openEdit(a: Address) {
    setEditing(a);
    setForm({ label: a.label, name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state, postalCode: a.postalCode, country: a.country, isDefault: a.isDefault });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = {
      label: form.label.trim(),
      name: form.name.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim() || "India",
      isDefault: form.isDefault,
    };
    if (!/^[0-9]{5,10}$/.test(cleaned.postalCode)) {
      toast.error("Invalid postal code", "Postal code must contain 5 to 10 digits.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api("/api/addresses", { method: "PUT", body: { ...cleaned, id: editing.id } });
        toast.success("Address updated");
      } else {
        await api("/api/addresses", { method: "POST", body: cleaned });
        toast.success("Address saved");
      }
      setOpen(false);
      await reload();
    } catch (err) {
      toast.error("Save failed", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  async function remove(a: Address) {
    try {
      await api(`/api/addresses?id=${a.id}`, { method: "DELETE" });
      toast.info("Address deleted");
      await reload();
    } catch (err) {
      toast.error("Delete failed", err instanceof Error ? err.message : undefined);
    }
  }

  if (loading) return <Loading label="Loading addresses…" />;

  return (
    <div>
      <div className="flex justify-end"><Button onClick={openCreate} icon={<MapPin className="h-4 w-4" />}>Add address</Button></div>
      {items.length === 0 ? (
        <EmptyState title="No saved addresses" message="Add a delivery address to speed up checkout." action={<Button onClick={openCreate}>Add your first address</Button>} />
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-bold text-ivory">{a.label}</p>
                    {a.isDefault && <Badge tone="emerald">Default</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-ivory-dim">{a.name} · {a.phone}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ivory-mute">{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{a.city}, {a.state} {a.postalCode}<br />{a.country}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(a)}>Edit</Button>
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(a)} icon={<Trash2 className="h-3.5 w-3.5" />}>Delete</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit address" : "Add address"}>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Label" required><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required /></Field>
          <Field label="Recipient name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <Field label="Phone" required><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></Field>
          <Field label="Postal code" required><Input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} required /></Field>
          <Field label="Address line 1" className="sm:col-span-2" required><Input value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} required /></Field>
          <Field label="Address line 2" className="sm:col-span-2"><Input value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} /></Field>
          <Field label="City" required><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required /></Field>
          <Field label="State" required><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required /></Field>
          <Field label="Country"><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-xs text-ivory-dim">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} className="accent-[#18A875]" />
            Set as default delivery address
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add address"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function WishlistTab() {
  const toast = useToast();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const r = await api<{ items: WishlistItem[] }>("/api/wishlist");
      setItems(r.items);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    api<{ items: WishlistItem[] }>("/api/wishlist")
      .then((r) => {
        if (mounted) setItems(r.items);
      })
      .catch(() => {
        if (mounted) setItems([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function move(product: WishlistItem["product"]) {
    try {
      await api("/api/cart", { method: "POST", body: { productId: product.id, quantity: product.moq } });
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.success("Moved to cart", `${product.moq} ${product.unit} added.`);
    } catch (e) {
      toast.error("Could not move to cart", e instanceof Error ? e.message : undefined);
    }
  }
  async function remove(id: number) {
    try {
      await api(`/api/wishlist?productId=${id}`, { method: "DELETE" });
      toast.info("Removed from wishlist");
      await reload();
    } catch (e) {
      toast.error("Remove failed", e instanceof Error ? e.message : undefined);
    }
  }

  if (loading) return <Loading label="Loading wishlist…" />;
  if (!items.length)
    return <EmptyState icon={<Heart className="h-8 w-8" />} title="Your wishlist is empty" message="Save products from the marketplace to compare and buy later."
      action={<Link href="/products" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 text-sm font-bold text-charcoal">Browse products</Link>} />;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((w) => (
        <Card key={w.id} className="overflow-hidden">
          <Link href={`/products/${w.product.id}`}><Thumb src={w.product.imageUrl} alt={w.product.name} className="aspect-[4/3] w-full" /></Link>
          <div className="p-4">
            <Link href={`/products/${w.product.id}`} className="line-clamp-2 font-display text-sm font-semibold text-ivory hover:text-emerald">{w.product.name}</Link>
            <p className="mt-1 text-xs text-ivory-mute">{w.seller?.businessName ?? w.seller?.name ?? "Supplier"}</p>
            <p className="mt-2 font-display text-lg font-bold text-emerald">{money(w.product.price)}</p>
            <p className="text-[11px] text-ivory-mute">MOQ {w.product.moq} {w.product.unit} · {w.product.stock} in stock</p>
            {w.product.status !== "approved" && <Badge tone="warn" className="mt-2">Awaiting approval</Badge>}
            <div className="mt-3 flex gap-2">
              <Button size="sm" className="flex-1" disabled={w.product.status !== "approved" || w.product.stock <= 0} onClick={() => move(w.product)}>Move to cart</Button>
              <Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(w.product.id)} icon={<Trash2 className="h-3.5 w-3.5" />}>Remove</Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function ReviewsTab() {
  const [items, setItems] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    api<{ items: Review[] }>("/api/reviews?mine=true")
      .then((r) => setItems(r.items))
      .catch((e) => toast.error("Could not load reviews", e instanceof Error ? e.message : undefined))
      .finally(() => setLoading(false));
  }, [toast]);

  async function remove(id: number) {
    try {
      await api(`/api/reviews?id=${id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((r) => r.id !== id));
      toast.info("Review deleted");
    } catch (e) {
      toast.error("Delete failed", e instanceof Error ? e.message : undefined);
    }
  }

  if (loading) return <Loading label="Loading reviews…" />;
  if (!items.length) return <EmptyState icon={<Star className="h-8 w-8" />} title="No reviews yet" message="Reviews unlock once one of your orders is delivered." />;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {items.map((r) => (
        <Card key={r.id} className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              {r.product && <Link href={`/products/${r.product.id}`} className="font-display text-sm font-semibold text-ivory hover:text-emerald">{r.product.name}</Link>}
              <div className="mt-1"><Stars value={r.rating} /></div>
            </div>
            <span className="text-[11px] text-ivory-mute">{formatDate(r.createdAt)}</span>
          </div>
          <p className="mt-2 font-display text-sm font-semibold text-gold">{r.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-ivory-dim">{r.comment}</p>
          <Button size="sm" variant="ghost" className="mt-2 text-danger" onClick={() => remove(r.id)}>Delete review</Button>
        </Card>
      ))}
    </div>
  );
}

function InquiriesTab() {
  const [items, setItems] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ items: Inquiry[] }>("/api/inquiries?scope=sent")
      .then((r) => setItems(r.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading label="Loading inquiries…" />;
  if (!items.length)
    return <EmptyState icon={<MessageSquareQuote className="h-8 w-8" />} title="No inquiries yet" message="Ask a supplier a question from any product page and the conversation lands here." />;

  return (
    <div className="space-y-3">
      {items.map((i) => (
        <Card key={i.id} className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-ivory">{i.subject}</p>
              <p className="text-[11px] text-ivory-mute">{i.product?.name} · {i.seller?.businessName ?? i.seller?.name} · {formatDate(i.createdAt)}</p>
            </div>
            <StatusBadge status={i.status} />
          </div>
          <p className="mt-2 text-xs text-ivory-dim">{i.message}</p>
          {i.reply && (
            <div className="mt-3 rounded-lg border border-emerald/30 bg-emerald/10 p-3">
              <p className="text-[11px] font-semibold tracking-wider text-emerald uppercase">Supplier reply</p>
              <p className="mt-1 text-xs text-ivory-dim">{i.reply}</p>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function PaymentsTab() {
  const [items, setItems] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ items: Payment[] }>("/api/payments")
      .then((r) => setItems(r.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading label="Loading payment history…" />;
  if (!items.length) return <EmptyState icon={<CreditCard className="h-8 w-8" />} title="No payments recorded" message="Payments made through the simulated gateway appear here with their reference numbers." />;

  return (
    <Table>
      <THead>
        <TR><TH>Reference</TH><TH>Order</TH><TH>Method</TH><TH>Mode</TH><TH className="text-right">Amount</TH><TH>Date</TH></TR>
      </THead>
      <tbody>
        {items.map((p) => (
          <TR key={p.id}>
            <TD className="font-semibold text-emerald">{p.reference}</TD>
            <TD>{p.orderNumber}</TD>
            <TD className="uppercase">{p.method}</TD>
            <TD><Badge tone={p.mode === "live" ? "emerald" : "warn"}>{p.mode}</Badge></TD>
            <TD className="text-right font-semibold text-ivory">{money(p.amount)}</TD>
            <TD className="text-xs">{formatDate(p.createdAt)}</TD>
          </TR>
        ))}
      </tbody>
    </Table>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-5xl px-4 py-16">
          <Loading label="Loading your account…" />
        </main>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
