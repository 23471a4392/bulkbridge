"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Boxes,
  Building2,
  CheckCircle2,
  Layers,
  MessageSquareQuote,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import { DashboardShell } from "@/components/dashboard-shell";
import { BarChart, DonutChart, LineChart } from "@/components/charts";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  SectionTitle,
  Select,
  Stat,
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
import { formatDate, formatDateTime, money } from "@/lib/utils";

type Stats = {
  counts: Record<string, number>;
  revenue: { gross: number; paid: number; delivered: number; commissionRate: number; commission: number; avgOrderValue: number };
  usersByRole: Array<{ role: string; count: number }>;
  ordersByStatus: Array<{ status: string; count: number }>;
  categories: Array<{ name: string; count: number }>;
  monthly: Array<{ month: string; revenue: number; orders: number }>;
  topProducts: Array<{ name: string; units: number; revenue: number }>;
  lowStock: Array<{ id: number; name: string; stock: number; threshold: number; seller: string }>;
  activity: Array<{ id: number; action: string; entity: string; entityId: string | null; createdAt: string; meta: string | null }>;
};
type AdminUser = {
  id: number; name: string; email: string; role: string; businessName: string | null; gstin: string | null;
  city: string | null; state: string | null; phone: string | null; verificationStatus: string; verificationNote: string | null;
  suspended: boolean; createdAt: string; productCount: number; orderCount: number; sellerRevenue: number; buyerSpend: number;
};
type AdminProduct = { id: number; name: string; sku: string | null; imageUrl: string | null; price: string | number; status: string; stock: number; moq: number; createdAt: string; seller: { id: number; businessName: string | null; name: string } | null; category: { name: string } | null };
type AdminOrder = { id: number; orderNumber: string; status: string; paymentStatus: string; total: number; createdAt: string; buyer: { businessName: string | null; name: string } | null; seller: { businessName: string | null; name: string } | null; items: Array<{ productName: string; quantity: number }> };
type Category = { id: number; name: string; slug: string; description: string | null; icon: string | null; productCount: number };
type Ticket = { id: number; ticketNumber: string; subject: string; category: string; priority: string; status: string; message: string; thread: Array<{ from: string; role: string; text: string; at: string }>; createdAt: string; owner: { name: string; businessName: string | null; email: string; role: string } | null };

const TABS = [
  { key: "overview", label: "Statistics" },
  { key: "users", label: "Users" },
  { key: "verification", label: "Verification" },
  { key: "products", label: "Products" },
  { key: "orders", label: "Orders" },
  { key: "categories", label: "Categories" },
  { key: "complaints", label: "Complaints" },
  { key: "revenue", label: "Revenue" },
];

function AdminContent() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const { user, loading: sessionLoading } = useSession();
  const [tabOverride, setTabOverride] = useState<string | null>(null);

  const [adminState, setAdminState] = useState<{
    userId: number;
    stats: Stats | null;
    users: AdminUser[];
    productItems: AdminProduct[];
    orderItems: AdminOrder[];
    cats: Category[];
    tickets: Ticket[];
    denied: boolean;
  } | null>(null);

  const [userFilter, setUserFilter] = useState({ q: "", role: "", verification: "", suspended: "" });
  const [productFilter, setProductFilter] = useState({ q: "", status: "" });
  const [orderFilter, setOrderFilter] = useState({ q: "", status: "" });
  const [busy, setBusy] = useState<string | null>(null);

  const [userModal, setUserModal] = useState<{ mode: "create" | "edit"; user?: AdminUser } | null>(null);
  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "retailer", businessName: "", gstin: "", phone: "", city: "", state: "", verificationStatus: "verified" });
  const [catModal, setCatModal] = useState<{ mode: "create" | "edit"; cat?: Category } | null>(null);
  const [catForm, setCatForm] = useState({ name: "", description: "", icon: "Package" });
  const [moderation, setModeration] = useState<{ product: AdminProduct; status: "approved" | "rejected" } | null>(null);
  const [moderationNote, setModerationNote] = useState("");
  const [rejectUser, setRejectUser] = useState<AdminUser | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [ticketModal, setTicketModal] = useState<Ticket | null>(null);
  const [ticketReply, setTicketReply] = useState("");

  const isAdmin = user?.role === "admin";
  const urlTab = searchParams.get("tab");
  const tab = tabOverride ?? (urlTab && TABS.some((x) => x.key === urlTab) ? urlTab : "overview");

  const loadAll = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const [s, u, p, o, c, t] = await Promise.all([
        api<Stats>("/api/admin/stats"),
        api<{ items: AdminUser[] }>("/api/admin/users"),
        api<{ items: AdminProduct[] }>("/api/products", { params: { scope: "admin", limit: 48 } }),
        api<{ items: AdminOrder[] }>("/api/orders", { params: { scope: "admin", limit: 48 } }),
        api<{ items: Category[] }>("/api/categories"),
        api<{ items: Ticket[] }>("/api/tickets", { params: { scope: "all" } }),
      ]);
      setAdminState({
        userId: user.id,
        stats: s,
        users: u.items,
        productItems: p.items,
        orderItems: o.items,
        cats: c.items,
        tickets: t.items,
        denied: false,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Access denied";
      setAdminState({
        userId: user.id,
        stats: null,
        users: [],
        productItems: [],
        orderItems: [],
        cats: [],
        tickets: [],
        denied: true,
      });
      toast.error("Admin console unavailable", message);
    }
  }, [user, isAdmin, toast]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    let mounted = true;
    Promise.all([
      api<Stats>("/api/admin/stats"),
      api<{ items: AdminUser[] }>("/api/admin/users"),
      api<{ items: AdminProduct[] }>("/api/products", { params: { scope: "admin", limit: 48 } }),
      api<{ items: AdminOrder[] }>("/api/orders", { params: { scope: "admin", limit: 48 } }),
      api<{ items: Category[] }>("/api/categories"),
      api<{ items: Ticket[] }>("/api/tickets", { params: { scope: "all" } }),
    ])
      .then(([s, u, p, o, c, t]) => {
        if (!mounted) return;
        setAdminState({
          userId: user.id,
          stats: s,
          users: u.items,
          productItems: p.items,
          orderItems: o.items,
          cats: c.items,
          tickets: t.items,
          denied: false,
        });
      })
      .catch((e) => {
        if (!mounted) return;
        const message = e instanceof Error ? e.message : "Access denied";
        setAdminState({
          userId: user.id,
          stats: null,
          users: [],
          productItems: [],
          orderItems: [],
          cats: [],
          tickets: [],
          denied: true,
        });
        toast.error("Admin console unavailable", message);
      });
    return () => {
      mounted = false;
    };
  }, [user, isAdmin, toast]);

  const activeAdmin = user && isAdmin && adminState?.userId === user.id ? adminState : null;
  const stats = activeAdmin?.stats ?? null;
  const users = activeAdmin?.users ?? [];
  const productItems = activeAdmin?.productItems ?? [];
  const orderItems = activeAdmin?.orderItems ?? [];
  const cats = activeAdmin?.cats ?? [];
  const tickets = activeAdmin?.tickets ?? [];
  const loading = Boolean(isAdmin) && !activeAdmin;
  const denied = Boolean(activeAdmin?.denied);

  function changeTab(next: string) {
    setTabOverride(next);
    window.history.replaceState(null, "", `/admin?tab=${next}`);
  }

  async function actUser(id: number, body: Record<string, unknown>, success: string) {
    setBusy(`user-${id}`);
    try {
      await api(`/api/admin/users/${id}`, { method: "PATCH", body });
      toast.success(success);
      loadAll();
    } catch (e) {
      toast.error("Action failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function saveUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy("user-save");
    try {
      if (userModal?.mode === "edit" && userModal.user) {
        await api(`/api/admin/users/${userModal.user.id}`, {
          method: "PATCH",
          body: { action: "update", name: userForm.name, email: userForm.email, businessName: userForm.businessName, gstin: userForm.gstin, phone: userForm.phone, city: userForm.city, state: userForm.state, role: userForm.role as never },
        });
        toast.success("User updated");
      } else {
        await api("/api/admin/users", { method: "POST", body: userForm });
        toast.success("User created", `${userForm.email} can now sign in.`);
      }
      setUserModal(null);
      loadAll();
    } catch (err) {
      toast.error("Save failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function moderateProduct(status: "approved" | "rejected") {
    if (!moderation) return;
    const note = moderationNote.trim();
    if (status === "rejected" && note.length < 5) {
      toast.error("Moderation reason required", "Provide at least 5 characters explaining the rejection.");
      return;
    }
    setBusy(`product-${moderation.product.id}`);
    try {
      await api(`/api/products/${moderation.product.id}`, {
        method: "PATCH",
        body: { status, moderationNote: note },
      });
      toast.success(status === "approved" ? "Product approved" : "Product rejected", "The supplier has been notified.");
      setModeration(null);
      setModerationNote("");
      loadAll();
    } catch (e) {
      toast.error("Moderation failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = catForm.name.trim();
    if (cleanName.length < 2) {
      toast.error("Category name required", "Enter at least 2 characters.");
      return;
    }
    const cleanPayload = {
      name: cleanName,
      description: catForm.description.trim(),
      icon: catForm.icon.trim() || "Package",
    };
    setBusy("cat");
    try {
      if (catModal?.mode === "edit" && catModal.cat) {
        await api("/api/categories", { method: "PUT", body: { id: catModal.cat.id, ...cleanPayload } });
        toast.success("Category updated");
      } else {
        await api("/api/categories", { method: "POST", body: cleanPayload });
        toast.success("Category created");
      }
      setCatModal(null);
      setCatForm({ name: "", description: "", icon: "Package" });
      loadAll();
    } catch (err) {
      toast.error("Save failed", err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function deleteCategory(c: Category) {
    setBusy(`cat-${c.id}`);
    try {
      await api(`/api/categories?id=${c.id}`, { method: "DELETE" });
      toast.info("Category deleted", "Products in it keep their history but lose the category link.");
      loadAll();
    } catch (e) {
      toast.error("Delete failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function replyTicket(status?: Ticket["status"]) {
    if (!ticketModal) return;
    if (ticketReply.trim().length < 2) return toast.error("Write a reply first");
    setBusy("ticket");
    try {
      const res = await api<{ ticket: Ticket }>("/api/tickets", { method: "PATCH", body: { id: ticketModal.id, text: ticketReply, status } });
      setTicketModal(res.ticket);
      setTicketReply("");
      toast.success(status ? `Ticket ${status.replace("_", " ")}` : "Reply sent");
      loadAll();
    } catch (e) {
      toast.error("Reply failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function updateOrder(id: number, status: string) {
    setBusy(`order-${id}`);
    try {
      await api(`/api/orders/${id}`, { method: "PATCH", body: { status, note: "Updated by platform administrator" } });
      toast.success(`Order ${status}`);
      loadAll();
    } catch (e) {
      toast.error("Update failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  if (sessionLoading) return <DashboardShell title="Admin console"><Loading label="Verifying administrator session…" /></DashboardShell>;

  if (denied || !user || user.role !== "admin")
    return (
      <DashboardShell title="Admin console">
        <EmptyState
          icon={<ShieldCheck className="h-8 w-8" />}
          title="Administrator access required"
          message="This console is protected by role-based authorisation on both the API and the route. Sign in with admin@bulkbridge.io / Admin@123 to continue."
          action={<Link href="/login?next=/admin"><Button>Go to sign in</Button></Link>}
        />
      </DashboardShell>
    );

  const filteredUsers = users.filter((u) => {
    const q = userFilter.q.toLowerCase();
    if (q && ![u.name, u.email, u.businessName ?? "", u.gstin ?? ""].some((v) => v.toLowerCase().includes(q))) return false;
    if (userFilter.role && u.role !== userFilter.role) return false;
    if (userFilter.verification && u.verificationStatus !== userFilter.verification) return false;
    if (userFilter.suspended === "true" && !u.suspended) return false;
    if (userFilter.suspended === "false" && u.suspended) return false;
    return true;
  });
  const filteredProducts = productItems.filter((p) => {
    const q = productFilter.q.toLowerCase();
    if (q && ![p.name, p.sku ?? "", p.seller?.businessName ?? ""].some((v) => v.toLowerCase().includes(q))) return false;
    if (productFilter.status && p.status !== productFilter.status) return false;
    return true;
  });
  const filteredOrders = orderItems.filter((o) => {
    const q = orderFilter.q.toLowerCase();
    if (q && ![o.orderNumber, o.buyer?.businessName ?? "", o.seller?.businessName ?? ""].some((v) => v.toLowerCase().includes(q))) return false;
    if (orderFilter.status && o.status !== orderFilter.status) return false;
    return true;
  });
  const pendingUsers = users.filter((u) => u.verificationStatus === "pending" && u.role !== "retailer");
  const pendingProducts = productItems.filter((p) => p.status === "pending");
  const openTickets = tickets.filter((t) => ["open", "in_progress"].includes(t.status));

  return (
    <DashboardShell
      title="Platform administration"
      subtitle="Users, verification, catalogue moderation, orders, categories, complaints and revenue"
      actions={<Button size="sm" variant="outline" onClick={loadAll} icon={<Activity className="h-4 w-4" />}>Refresh data</Button>}
    >
      {loading && <Loading label="Loading platform data…" />}

      {!loading && stats && (
        <>
          <Tabs active={tab} onChange={changeTab} tabs={[
            { key: "overview", label: "Statistics" },
            { key: "users", label: "Users", badge: users.length },
            { key: "verification", label: "Verification", badge: pendingUsers.length },
            { key: "products", label: "Products", badge: pendingProducts.length },
            { key: "orders", label: "Orders", badge: orderItems.length },
            { key: "categories", label: "Categories", badge: cats.length },
            { key: "complaints", label: "Complaints", badge: openTickets.length },
            { key: "revenue", label: "Revenue" },
          ]} />

          <div className="mt-6">
            {tab === "overview" && <OverviewTab stats={stats} />}

            {tab === "users" && (
              <section>
                <SectionTitle title="User management" subtitle="Create accounts, change roles, suspend access and inspect activity."
                  action={<Button size="sm" onClick={() => { setUserForm({ name: "", email: "", password: "", role: "retailer", businessName: "", gstin: "", phone: "", city: "", state: "", verificationStatus: "verified" }); setUserModal({ mode: "create" }); }} icon={<Plus className="h-4 w-4" />}>Create user</Button>} />
                <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-4">
                  <Input placeholder="Search name, email, GSTIN" value={userFilter.q} onChange={(e) => setUserFilter({ ...userFilter, q: e.target.value })} />
                  <Select value={userFilter.role} onChange={(e) => setUserFilter({ ...userFilter, role: e.target.value })}>
                    <option value="">All roles</option>
                    {["manufacturer", "wholesaler", "retailer", "admin"].map((r) => <option key={r} value={r}>{r}</option>)}
                  </Select>
                  <Select value={userFilter.verification} onChange={(e) => setUserFilter({ ...userFilter, verification: e.target.value })}>
                    <option value="">Any verification</option>
                    {["pending", "verified", "rejected"].map((r) => <option key={r} value={r}>{r}</option>)}
                  </Select>
                  <Select value={userFilter.suspended} onChange={(e) => setUserFilter({ ...userFilter, suspended: e.target.value })}>
                    <option value="">Any status</option>
                    <option value="false">Active only</option>
                    <option value="true">Suspended only</option>
                  </Select>
                </Card>
                <Table>
                  <THead><TR><TH>User</TH><TH>Role</TH><TH>Business</TH><TH>Verification</TH><TH className="text-right">Products</TH><TH className="text-right">Orders</TH><TH className="text-right">Value</TH><TH className="text-right">Actions</TH></TR></THead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <TR key={u.id}>
                        <TD>
                          <p className="font-semibold text-ivory">{u.name}</p>
                          <p className="text-[11px] text-ivory-mute">{u.email}</p>
                          {u.suspended && <Badge tone="danger" className="mt-1">Suspended</Badge>}
                        </TD>
                        <TD><Badge tone={u.role === "admin" ? "gold" : "neutral"}>{u.role}</Badge></TD>
                        <TD className="max-w-[12rem]">
                          <p className="truncate text-xs">{u.businessName ?? "—"}</p>
                          <p className="text-[11px] text-ivory-mute">{u.gstin ?? "No GSTIN"} · {u.city ?? "—"}</p>
                        </TD>
                        <TD><StatusBadge status={u.verificationStatus} /></TD>
                        <TD className="text-right">{u.productCount}</TD>
                        <TD className="text-right">{u.orderCount}</TD>
                        <TD className="text-right text-emerald">{money(u.role === "manufacturer" ? u.sellerRevenue : u.buyerSpend)}</TD>
                        <TD>
                          <div className="flex flex-wrap justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => { setUserModal({ mode: "edit", user: u }); setUserForm({ name: u.name, email: u.email, password: "", role: u.role, businessName: u.businessName ?? "", gstin: u.gstin ?? "", phone: u.phone ?? "", city: u.city ?? "", state: u.state ?? "", verificationStatus: u.verificationStatus }); }}>Edit</Button>
                            {u.suspended ? (
                              <Button size="sm" variant="ghost" loading={busy === `user-${u.id}`} onClick={() => actUser(u.id, { action: "reinstate" }, "Account reinstated")}>Reinstate</Button>
                            ) : (
                              <Button size="sm" variant="ghost" className="text-warn" loading={busy === `user-${u.id}`} onClick={() => actUser(u.id, { action: "suspend", verificationNote: "Suspended by administrator" }, "Account suspended")}>Suspend</Button>
                            )}
                            <Button size="sm" variant="ghost" className="text-danger" loading={busy === `user-${u.id}`} onClick={() => actUser(u.id, { action: "delete" }, "User deleted")}>Delete</Button>
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </tbody>
                </Table>
                {filteredUsers.length === 0 && <EmptyState title="No users match these filters" />}
              </section>
            )}

            {tab === "verification" && (
              <section>
                <SectionTitle title="Business verification queue" subtitle="Approve GSTIN and business details before suppliers can trade." />
                {pendingUsers.length === 0 ? (
                  <EmptyState icon={<BadgeCheck className="h-8 w-8" />} title="Queue is clear" message="No manufacturer or wholesaler accounts are awaiting verification." />
                ) : (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {pendingUsers.map((u) => (
                      <Card key={u.id} className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-display text-sm font-bold text-ivory"><Building2 className="h-4 w-4 text-gold" />{u.businessName ?? u.name}</p>
                            <p className="text-[11px] text-ivory-mute">{u.name} · {u.email} · {u.phone ?? "—"}</p>
                            <p className="mt-1 text-xs text-ivory-dim">GSTIN <strong className="text-ivory">{u.gstin ?? "not provided"}</strong> · {u.city}, {u.state}</p>
                            <p className="mt-1 text-[11px] text-ivory-mute">Registered {formatDate(u.createdAt)} · role {u.role}</p>
                          </div>
                          <StatusBadge status={u.verificationStatus} />
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button size="sm" loading={busy === `user-${u.id}`} onClick={() => actUser(u.id, { action: "verify" }, `${u.businessName ?? u.name} verified`)} icon={<CheckCircle2 className="h-3.5 w-3.5" />}>Verify business</Button>
                          <Button size="sm" variant="danger" onClick={() => { setRejectUser(u); setRejectNote(""); }} icon={<XCircle className="h-3.5 w-3.5" />}>Reject</Button>
                          <Link href={`/manufacturers?verified=false`}><Button size="sm" variant="ghost">View public profile</Button></Link>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}

                <SectionTitle title="Recently verified" />
                <Table>
                  <THead><TR><TH>Business</TH><TH>Role</TH><TH>GSTIN</TH><TH>Status</TH><TH>Note</TH></TR></THead>
                  <tbody>
                    {users.filter((u) => u.verificationStatus !== "pending" && u.role !== "retailer").slice(0, 8).map((u) => (
                      <TR key={u.id}>
                        <TD className="font-semibold text-ivory">{u.businessName ?? u.name}</TD>
                        <TD>{u.role}</TD>
                        <TD className="text-xs">{u.gstin ?? "—"}</TD>
                        <TD><StatusBadge status={u.verificationStatus} /></TD>
                        <TD className="max-w-[18rem] truncate text-xs text-ivory-mute">{u.verificationNote ?? "—"}</TD>
                      </TR>
                    ))}
                  </tbody>
                </Table>
              </section>
            )}

            {tab === "products" && (
              <section>
                <SectionTitle title="Product approval" subtitle={`${pendingProducts.length} listing(s) awaiting moderation out of ${productItems.length} total.`} />
                <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
                  <Input placeholder="Search products or suppliers" value={productFilter.q} onChange={(e) => setProductFilter({ ...productFilter, q: e.target.value })} />
                  <Select value={productFilter.status} onChange={(e) => setProductFilter({ ...productFilter, status: e.target.value })}>
                    <option value="">All statuses</option>
                    {["pending", "approved", "rejected", "archived"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Card>
                <Table>
                  <THead><TR><TH>Product</TH><TH>Supplier</TH><TH>Category</TH><TH className="text-right">Price</TH><TH className="text-right">MOQ</TH><TH className="text-right">Stock</TH><TH>Status</TH><TH className="text-right">Actions</TH></TR></THead>
                  <tbody>
                    {filteredProducts.map((p) => (
                      <TR key={p.id}>
                        <TD>
                          <div className="flex items-center gap-3">
                            <Thumb src={p.imageUrl} alt={p.name} className="h-10 w-10 rounded-lg border border-graphite-3" />
                            <div className="min-w-0">
                              <Link href={`/products/${p.id}`} className="block max-w-[16rem] truncate font-semibold text-ivory hover:text-emerald">{p.name}</Link>
                              <span className="text-[11px] text-ivory-mute">{p.sku}</span>
                            </div>
                          </div>
                        </TD>
                        <TD className="max-w-[12rem] truncate text-xs">{p.seller?.businessName ?? p.seller?.name ?? "—"}</TD>
                        <TD className="text-xs">{p.category?.name ?? "—"}</TD>
                        <TD className="text-right text-emerald">{money(Number(p.price))}</TD>
                        <TD className="text-right">{p.moq}</TD>
                        <TD className="text-right">{p.stock}</TD>
                        <TD><StatusBadge status={p.status} /></TD>
                        <TD>
                          <div className="flex justify-end gap-1">
                            {p.status !== "approved" && <Button size="sm" loading={busy === `product-${p.id}`} onClick={() => { setModeration({ product: p, status: "approved" }); setModerationNote(""); }}>Approve</Button>}
                            {p.status !== "rejected" && <Button size="sm" variant="ghost" className="text-danger" onClick={() => { setModeration({ product: p, status: "rejected" }); setModerationNote(""); }}>Reject</Button>}
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </tbody>
                </Table>
                {filteredProducts.length === 0 && <EmptyState title="No products match these filters" />}
              </section>
            )}

            {tab === "orders" && (
              <section>
                <SectionTitle title="Order monitoring" subtitle="Every transaction across the platform with live status." />
                <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
                  <Input placeholder="Search order number, buyer or supplier" value={orderFilter.q} onChange={(e) => setOrderFilter({ ...orderFilter, q: e.target.value })} />
                  <Select value={orderFilter.status} onChange={(e) => setOrderFilter({ ...orderFilter, status: e.target.value })}>
                    <option value="">All statuses</option>
                    {["pending", "accepted", "processing", "shipped", "delivered", "rejected", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Card>
                <Table>
                  <THead><TR><TH>Order</TH><TH>Buyer</TH><TH>Supplier</TH><TH>Date</TH><TH>Items</TH><TH>Status</TH><TH>Payment</TH><TH className="text-right">Value</TH><TH className="text-right">Actions</TH></TR></THead>
                  <tbody>
                    {filteredOrders.map((o) => (
                      <TR key={o.id}>
                        <TD><Link href={`/orders/${o.id}`} className="font-semibold text-emerald hover:underline">{o.orderNumber}</Link></TD>
                        <TD className="max-w-[10rem] truncate text-xs">{o.buyer?.businessName ?? o.buyer?.name ?? "—"}</TD>
                        <TD className="max-w-[10rem] truncate text-xs">{o.seller?.businessName ?? o.seller?.name ?? "—"}</TD>
                        <TD className="text-xs">{formatDate(o.createdAt)}</TD>
                        <TD className="text-xs">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}</TD>
                        <TD><StatusBadge status={o.status} /></TD>
                        <TD><StatusBadge status={o.paymentStatus} /></TD>
                        <TD className="text-right font-semibold text-gold">{money(o.total)}</TD>
                        <TD>
                          <div className="flex justify-end gap-1">
                            {o.status === "pending" && <Button size="sm" variant="ghost" loading={busy === `order-${o.id}`} onClick={() => updateOrder(o.id, "accepted")}>Accept</Button>}
                            {["pending", "accepted", "processing"].includes(o.status) && <Button size="sm" variant="ghost" className="text-danger" loading={busy === `order-${o.id}`} onClick={() => updateOrder(o.id, "cancelled")}>Cancel</Button>}
                            <Button size="sm" variant="outline" onClick={() => window.open(`/api/orders/${o.id}/invoice`, "_blank")}>Invoice</Button>
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </tbody>
                </Table>
                {filteredOrders.length === 0 && <EmptyState title="No orders match these filters" />}
              </section>
            )}

            {tab === "categories" && (
              <section>
                <SectionTitle title="Category management" subtitle="Taxonomy used across marketplace filters and analytics."
                  action={<Button size="sm" onClick={() => { setCatForm({ name: "", description: "", icon: "Package" }); setCatModal({ mode: "create" }); }} icon={<Plus className="h-4 w-4" />}>Add category</Button>} />
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {cats.map((c) => (
                    <Card key={c.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-display text-sm font-bold text-ivory"><Layers className="h-4 w-4 text-emerald" />{c.name}</p>
                          <p className="text-[11px] text-ivory-mute">/{c.slug}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-ivory-dim">{c.description}</p>
                        </div>
                        <Badge tone="gold">{c.productCount}</Badge>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="ghost" onClick={() => { setCatModal({ mode: "edit", cat: c }); setCatForm({ name: c.name, description: c.description ?? "", icon: c.icon ?? "Package" }); }}>Edit</Button>
                        <Link href={`/products?category=${c.id}`}><Button size="sm" variant="ghost">View products</Button></Link>
                        <Button size="sm" variant="ghost" className="text-danger" loading={busy === `cat-${c.id}`} onClick={() => deleteCategory(c)} icon={<Trash2 className="h-3.5 w-3.5" />}>Delete</Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {tab === "complaints" && (
              <section>
                <SectionTitle title="Complaint & support management" subtitle={`${openTickets.length} open ticket(s) of ${tickets.length} total.`} />
                {tickets.length === 0 ? (
                  <EmptyState icon={<MessageSquareQuote className="h-8 w-8" />} title="No support tickets" message="Tickets raised by buyers and suppliers appear here for resolution." />
                ) : (
                  <div className="space-y-3">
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
                            <p className="mt-1 font-semibold text-ivory">{t.subject}</p>
                            <p className="text-[11px] text-ivory-mute">
                              {t.owner?.businessName ?? t.owner?.name} ({t.owner?.role}) · {t.owner?.email} · raised {formatDateTime(t.createdAt)}
                            </p>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => { setTicketModal(t); setTicketReply(""); }}>Open thread</Button>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs text-ivory-dim">{t.message}</p>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            )}

            {tab === "revenue" && <RevenueTab stats={stats} />}
          </div>
        </>
      )}

      {/* --------------------------------- modals -------------------------------- */}
      <Modal open={Boolean(userModal)} onClose={() => setUserModal(null)} title={userModal?.mode === "edit" ? `Edit ${userModal.user?.name}` : "Create platform user"}>
        <form onSubmit={saveUser} className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required><Input value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} required minLength={2} /></Field>
          <Field label="Email" required><Input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required /></Field>
          {userModal?.mode === "create" && (
            <Field label="Temporary password" required hint="Minimum 8 characters"><Input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required minLength={8} /></Field>
          )}
          <Field label="Role" required>
            <Select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
              {["manufacturer", "wholesaler", "retailer", "admin"].map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="Business name"><Input value={userForm.businessName} onChange={(e) => setUserForm({ ...userForm, businessName: e.target.value })} /></Field>
          <Field label="GSTIN"><Input value={userForm.gstin} onChange={(e) => setUserForm({ ...userForm, gstin: e.target.value.toUpperCase() })} maxLength={15} /></Field>
          <Field label="Phone"><Input value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} /></Field>
          <Field label="City"><Input value={userForm.city} onChange={(e) => setUserForm({ ...userForm, city: e.target.value })} /></Field>
          <Field label="State"><Input value={userForm.state} onChange={(e) => setUserForm({ ...userForm, state: e.target.value })} /></Field>
          <Field label="Verification">
            <Select value={userForm.verificationStatus} onChange={(e) => setUserForm({ ...userForm, verificationStatus: e.target.value })}>
              {["pending", "verified", "rejected"].map((v) => <option key={v} value={v}>{v}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => setUserModal(null)}>Cancel</Button>
            <Button type="submit" loading={busy === "user-save"}>{userModal?.mode === "edit" ? "Save changes" : "Create user"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(catModal)} onClose={() => setCatModal(null)} title={catModal?.mode === "edit" ? "Edit category" : "Create category"} size="sm">
        <form onSubmit={saveCategory} className="space-y-4">
          <Field label="Category name" required><Input value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required minLength={2} /></Field>
          <Field label="Description"><Textarea rows={3} value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCatModal(null)}>Cancel</Button>
            <Button type="submit" loading={busy === "cat"}>{catModal?.mode === "edit" ? "Save category" : "Create category"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(moderation)} onClose={() => setModeration(null)} size="sm"
        title={moderation?.status === "approved" ? "Approve product" : "Reject product"}
        description={moderation?.product.name}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModeration(null)}>Cancel</Button>
            <Button
              variant={moderation?.status === "approved" ? "primary" : "danger"}
              disabled={moderation?.status === "rejected" && moderationNote.trim().length < 5}
              loading={busy === `product-${moderation?.product.id}`}
              onClick={() => moderation && moderateProduct(moderation.status)}
            >
              Confirm {moderation?.status}
            </Button>
          </>
        }>
        {moderation && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-xl border border-graphite-3 bg-charcoal/40 p-3">
              <Thumb src={moderation.product.imageUrl} alt={moderation.product.name} className="h-14 w-14 rounded-lg border border-graphite-3" />
              <div className="text-xs text-ivory-mute">
                <p className="font-semibold text-ivory">{moderation.product.name}</p>
                <p>{moderation.product.sku} · {money(Number(moderation.product.price))} · MOQ {moderation.product.moq} · stock {moderation.product.stock}</p>
                <p>Supplier: {moderation.product.seller?.businessName ?? moderation.product.seller?.name}</p>
              </div>
            </div>
            <Field label={moderation.status === "rejected" ? "Reason (sent to supplier)" : "Moderation note (optional)"} required={moderation.status === "rejected"}>
              <Textarea rows={3} value={moderationNote} onChange={(e) => setModerationNote(e.target.value)} placeholder={moderation.status === "rejected" ? "Missing certification documents…" : "Approved after document check."} />
            </Field>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(rejectUser)} onClose={() => setRejectUser(null)} size="sm" title="Reject verification" description={rejectUser?.businessName ?? rejectUser?.name}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectUser(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={rejectNote.trim().length < 5}
              loading={busy === `user-${rejectUser?.id}`}
              onClick={() =>
                rejectUser &&
                actUser(
                  rejectUser.id,
                  { action: "reject", verificationNote: rejectNote.trim() },
                  "Verification rejected"
                ).then(() => setRejectUser(null))
              }
            >
              Reject verification
            </Button>
          </>
        }>
        <Field label="Reason" required>
          <Textarea rows={3} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="GSTIN could not be validated against the portal…" />
        </Field>
      </Modal>

      <Modal open={Boolean(ticketModal)} onClose={() => setTicketModal(null)} size="lg"
        title={ticketModal ? `${ticketModal.ticketNumber} — ${ticketModal.subject}` : ""}
        description={ticketModal ? `${ticketModal.owner?.businessName ?? ticketModal.owner?.name} · ${ticketModal.category} · ${ticketModal.priority} priority` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setTicketModal(null)}>Close</Button>
            {ticketModal && ticketModal.status !== "resolved" && <Button variant="secondary" loading={busy === "ticket"} onClick={() => replyTicket("resolved")}>Resolve ticket</Button>}
            {ticketModal && ticketModal.status === "resolved" && <Button variant="ghost" loading={busy === "ticket"} onClick={() => replyTicket("closed")}>Close ticket</Button>}
            <Button loading={busy === "ticket"} onClick={() => replyTicket()}>Send reply</Button>
          </>
        }>
        {ticketModal && (
          <div className="space-y-3">
            {ticketModal.thread.map((m, i) => (
              <div key={i} className={`rounded-xl border p-3 ${m.role === "admin" ? "border-gold/30 bg-gold/5" : "border-graphite-3 bg-charcoal/40"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ivory">{m.from} <span className="text-ivory-mute">· {m.role}</span></p>
                  <span className="text-[11px] text-ivory-mute">{formatDateTime(m.at)}</span>
                </div>
                <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ivory-dim">{m.text}</p>
              </div>
            ))}
            <Field label="Administrator reply"><Textarea rows={4} value={ticketReply} onChange={(e) => setTicketReply(e.target.value)} placeholder="Explain the resolution, refund or next step…" /></Field>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}

function OverviewTab({ stats }: { stats: Stats }) {
  const [activityQuery, setActivityQuery] = useState("");
  const [activityEntity, setActivityEntity] = useState("");
  const c = stats.counts;
  const entityOptions = Array.from(new Set(stats.activity.map((a) => a.entity))).sort();
  const normalizedQuery = activityQuery.trim().toLowerCase();
  const filteredActivity = stats.activity.filter((a) => {
    if (activityEntity && a.entity !== activityEntity) return false;
    if (!normalizedQuery) return true;
    const haystack = `${a.action} ${a.entity} ${a.entityId ?? ""} ${a.meta ?? ""}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Registered users" value={c.users} icon={<Users className="h-5 w-5" aria-hidden="true" />} />
        <Stat label="Live products" value={c.products} delta={`${c.pendingProducts} awaiting approval`} icon={<Boxes className="h-5 w-5" aria-hidden="true" />} tone="gold" />
        <Stat label="Orders processed" value={c.orders} delta={`AOV ${money(stats.revenue.avgOrderValue)}`} icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />} />
        <Stat label="Gross merchandise value" value={money(stats.revenue.gross)} delta={`${money(stats.revenue.paid)} settled`} icon={<BadgeCheck className="h-5 w-5" aria-hidden="true" />} tone="gold" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Pending verifications" value={c.pendingVerifications} icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />} tone={c.pendingVerifications ? "danger" : "emerald"} />
        <Stat label="Open complaints" value={c.openTickets} icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />} tone={c.openTickets ? "gold" : "emerald"} />
        <Stat label="Active quotations" value={c.activeQuotations} delta={`${c.quotations} all time`} icon={<MessageSquareQuote className="h-5 w-5" aria-hidden="true" />} />
        <Stat label="Average supplier rating" value={`${c.avgRating} ★`} delta={`${c.reviews} reviews`} icon={<BadgeCheck className="h-5 w-5" aria-hidden="true" />} tone="neutral" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <SectionTitle title="Platform GMV by month" subtitle="Order value created each month." />
          <LineChart data={stats.monthly.map((m) => ({ label: m.month, value: m.revenue }))} prefix="₹" />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Users by role" />
          <DonutChart data={stats.usersByRole.map((r) => ({ label: r.role, value: r.count }))} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <SectionTitle title="Orders by status" />
          <BarChart data={stats.ordersByStatus.map((o) => ({ label: o.status.slice(0, 6), value: o.count }))} height={170} />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Products per category" />
          <BarChart data={stats.categories.map((x) => ({ label: x.name.split(" ")[0], value: x.count }))} color="#D6AD63" height={170} />
        </Card>
        <Card className="p-5">
          <SectionTitle title="Recent admin activity" />
          {stats.activity.length === 0 ? (
            <p className="text-xs text-ivory-mute">Audit entries appear as administrators moderate users and products.</p>
          ) : (
            <>
              <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_7.5rem]">
                <Input
                  type="search"
                  aria-label="Filter recent audit activity"
                  value={activityQuery}
                  onChange={(e) => setActivityQuery(e.target.value)}
                  placeholder="Filter audit log…"
                  className="h-8 text-xs"
                />
                <Select
                  aria-label="Filter audit log by entity"
                  value={activityEntity}
                  onChange={(e) => setActivityEntity(e.target.value)}
                  className="h-8 text-xs"
                >
                  <option value="">All entities</option>
                  {entityOptions.map((entity) => (
                    <option key={entity} value={entity}>
                      {entity}
                    </option>
                  ))}
                </Select>
              </div>
              {filteredActivity.length === 0 ? (
                <div className="rounded-lg border border-graphite-3 bg-charcoal/40 p-3 text-xs text-ivory-mute">
                  No audit entries match the current filter.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setActivityQuery("");
                      setActivityEntity("");
                    }}
                    className="font-semibold text-gold hover:underline"
                  >
                    Reset
                  </button>
                </div>
              ) : (
                <ul className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
                  {filteredActivity.slice(0, 12).map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-2 border-b border-graphite-3 pb-2 last:border-0">
                      <span className="text-ivory-dim"><strong className="text-ivory">{a.action}</strong> · {a.entity} {a.entityId ? `#${a.entityId}` : ""}</span>
                      <span className="shrink-0 text-ivory-mute">{formatDateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle title="Low stock across the platform" subtitle="Suppliers are notified automatically; you can see platform-wide risk here." />
        {stats.lowStock.length === 0 ? (
          <EmptyState title="No stock risks" message="Every listed product is above its reorder threshold." />
        ) : (
          <Table className="border-0">
            <THead><TR><TH>Product</TH><TH>Supplier</TH><TH className="text-right">Stock</TH><TH className="text-right">Threshold</TH></TR></THead>
            <tbody>
              {stats.lowStock.map((p) => (
                <TR key={p.id}>
                  <TD className="font-semibold text-ivory">{p.name}</TD>
                  <TD className="text-xs">{p.seller}</TD>
                  <TD className="text-right text-danger">{p.stock}</TD>
                  <TD className="text-right">{p.threshold}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function RevenueTab({ stats }: { stats: Stats }) {
  const r = stats.revenue;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Gross merchandise value" value={money(r.gross)} icon={<TrendingUp className="h-5 w-5" />} />
        <Stat label="Settled payments" value={money(r.paid)} icon={<BadgeCheck className="h-5 w-5" />} tone="gold" />
        <Stat label="Delivered value" value={money(r.delivered)} icon={<Boxes className="h-5 w-5" />} />
        <Stat label={`Platform commission (${r.commissionRate}%)`} value={money(r.commission)} delta="Configurable via PLATFORM_COMMISSION_RATE" icon={<TrendingUp className="h-5 w-5" />} tone="neutral" />
      </div>

      <Card className="p-5">
        <SectionTitle title="Revenue & order volume" subtitle="Monthly GMV with order counts." />
        <div className="grid gap-6 lg:grid-cols-2">
          <LineChart data={stats.monthly.map((m) => ({ label: m.month, value: m.revenue }))} prefix="₹" />
          <BarChart data={stats.monthly.map((m) => ({ label: m.month, value: m.orders }))} color="#D6AD63" height={180} />
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle title="Top products by volume" subtitle="Units shipped across all suppliers." />
        {stats.topProducts.length === 0 ? (
          <EmptyState title="No sales recorded yet" />
        ) : (
          <Table className="border-0">
            <THead><TR><TH>Product</TH><TH className="text-right">Units</TH><TH className="text-right">Revenue</TH><TH className="text-right">Share of GMV</TH></TR></THead>
            <tbody>
              {stats.topProducts.map((p) => (
                <TR key={p.name}>
                  <TD className="font-semibold text-ivory">{p.name}</TD>
                  <TD className="text-right">{p.units}</TD>
                  <TD className="text-right text-emerald">{money(p.revenue)}</TD>
                  <TD className="text-right text-gold">{r.gross ? ((p.revenue / r.gross) * 100).toFixed(1) : "0.0"}%</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <DashboardShell title="Admin console">
          <Loading label="Loading administrator console…" />
        </DashboardShell>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
