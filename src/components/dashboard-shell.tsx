"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Boxes,
  Building2,
  FileText,
  Handshake,
  LayoutDashboard,
  LogOut,
  MessageSquareQuote,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Users,
  Warehouse,
  Heart,
  MapPin,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useSession } from "@/lib/session-store";
import { cn, roleLabel } from "@/lib/utils";
import { Badge, Button, Loading } from "@/components/ui";

type NavItem = { href: string; label: string; icon: ReactNode; section?: string };

const MANUFACTURER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, section: "dashboard" },
  { href: "/dashboard/products", label: "Products", icon: <Boxes className="h-4 w-4" />, section: "products" },
  { href: "/dashboard/inventory", label: "Inventory", icon: <Warehouse className="h-4 w-4" />, section: "inventory" },
  { href: "/dashboard/orders", label: "Incoming orders", icon: <ShoppingCart className="h-4 w-4" />, section: "orders" },
  { href: "/dashboard/quotations", label: "Quotations", icon: <Handshake className="h-4 w-4" />, section: "quotations" },
  { href: "/dashboard/inquiries", label: "Inquiries", icon: <MessageSquareQuote className="h-4 w-4" />, section: "inquiries" },
  { href: "/dashboard/analytics", label: "Sales analytics", icon: <BarChart3 className="h-4 w-4" />, section: "analytics" },
  { href: "/dashboard/invoices", label: "Invoices", icon: <FileText className="h-4 w-4" />, section: "invoices" },
];

const BUYER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, section: "dashboard" },
  { href: "/products", label: "Browse marketplace", icon: <Package className="h-4 w-4" /> },
  { href: "/compare", label: "Compare suppliers", icon: <BarChart3 className="h-4 w-4" />, section: "compare" },
  { href: "/cart", label: "Cart & checkout", icon: <ShoppingCart className="h-4 w-4" /> },
  { href: "/orders", label: "Orders & tracking", icon: <Truck className="h-4 w-4" />, section: "orders" },
  { href: "/dashboard/quotations", label: "My quotations", icon: <Handshake className="h-4 w-4" />, section: "quotations" },
  { href: "/account?tab=wishlist", label: "Wishlist", icon: <Heart className="h-4 w-4" /> },
  { href: "/account?tab=addresses", label: "Saved addresses", icon: <MapPin className="h-4 w-4" /> },
  { href: "/account?tab=reviews", label: "My reviews", icon: <Star className="h-4 w-4" /> },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Platform statistics", icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: "/admin?tab=users", label: "Users & suspension", icon: <Users className="h-4 w-4" /> },
  { href: "/admin?tab=verification", label: "Verification queue", icon: <ShieldCheck className="h-4 w-4" /> },
  { href: "/admin?tab=products", label: "Product approval", icon: <Boxes className="h-4 w-4" /> },
  { href: "/admin?tab=orders", label: "Order monitoring", icon: <Truck className="h-4 w-4" /> },
  { href: "/admin?tab=categories", label: "Categories", icon: <Building2 className="h-4 w-4" /> },
  { href: "/admin?tab=complaints", label: "Complaints", icon: <MessageSquareQuote className="h-4 w-4" /> },
  { href: "/admin?tab=revenue", label: "Revenue analytics", icon: <BarChart3 className="h-4 w-4" /> },
];

export function navForRole(role: string): NavItem[] {
  if (role === "manufacturer") return [...MANUFACTURER_NAV, { href: "/account", label: "Business profile", icon: <Settings className="h-4 w-4" /> }];
  if (role === "admin") return ADMIN_NAV;
  return [...BUYER_NAV, { href: "/account", label: "Account settings", icon: <Settings className="h-4 w-4" /> }];
}

export function DashboardShell({
  title,
  subtitle,
  actions,
  children,
  section,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  section?: string;
}) {
  const { user, loading, start } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (loading || !user) return <Loading label="Verifying your session…" />;

  const items = navForRole(user.role);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-graphite-3 px-4 py-4">
        <p className="text-[11px] font-semibold tracking-widest text-ivory-mute uppercase">
          {roleLabel(user.role)} console
        </p>
        <p className="mt-1 truncate font-display text-sm font-bold text-ivory">
          {user.businessName ?? user.name}
        </p>
        <div className="mt-2">
          <Badge tone={user.verificationStatus === "verified" ? "emerald" : "warn"}>
            {user.verificationStatus}
          </Badge>
        </div>
      </div>
      <nav aria-label="Dashboard navigation" className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {items.map((item) => {
          const active =
            section && item.section
              ? item.section === section
              : item.href === "/dashboard" || item.href === "/admin"
                ? pathname === item.href
                : item.section
                  ? pathname.startsWith(item.href)
                  : pathname === item.href;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition",
                active
                  ? "bg-emerald/15 text-emerald"
                  : "text-ivory-dim hover:bg-graphite-2 hover:text-ivory"
              )}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-graphite-3 p-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ivory-dim transition hover:bg-graphite-2 hover:text-ivory"
        >
          <Package aria-hidden="true" className="h-4 w-4" /> Back to marketplace
        </Link>
        <Button
          variant="ghost"
          className="w-full justify-start text-danger hover:bg-danger/10"
          onClick={async () => {
            await api("/api/auth/logout", { method: "POST" });
            router.push("/login");
            router.refresh();
          }}
        >
          <LogOut aria-hidden="true" className="h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-graphite-3 bg-graphite/60 lg:block">
        {sidebar}
      </aside>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Dashboard navigation drawer" className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <aside className="absolute top-0 left-0 h-full w-72 border-r border-graphite-3 bg-graphite">
            {sidebar}
          </aside>
        </div>
      )}

      <main className="min-w-0">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-graphite-3 bg-charcoal/92 px-4 py-3 backdrop-blur lg:px-8">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            className="rounded-lg border border-graphite-3 p-2 text-ivory-dim lg:hidden"
            aria-label="Open menu"
          >
            <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg font-bold text-ivory">{title}</h1>
            {subtitle && <p className="truncate text-xs text-ivory-mute">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </div>
        <div className="p-4 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
