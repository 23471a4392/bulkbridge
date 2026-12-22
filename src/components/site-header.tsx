"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  Store,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/client-api";
import { useSession } from "@/lib/session-store";
import { cn, roleLabel } from "@/lib/utils";
import { displayEntityName, getInitials } from "@/lib/user-display";
import { Badge } from "@/components/ui";

const NAV = [
  { href: "/products", label: "Marketplace" },
  { href: "/manufacturers", label: "Suppliers" },
  { href: "/categories", label: "Categories" },
  { href: "/quotations", label: "Quotations" },
];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, start } = useSession();
  const [q, setQ] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [notifCount, setNotifCount] = useState(0);
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [mobilePath, setMobilePath] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const menuOpen = menuPath === pathname;
  const mobileNav = mobilePath === pathname;

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (!menuOpen && !mobileNav) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuPath(null);
        setMobilePath(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, mobileNav]);

  useEffect(() => {
    async function refreshCounts() {
      if (!user) {
        setCartCount(0);
        setNotifCount(0);
        return;
      }
      try {
        const [cart, notifs] = await Promise.all([
          api<{ count: number }>("/api/cart?countOnly=true").catch(() => null),
          api<{ unread: number }>("/api/notifications?unreadOnly=true").catch(() => null),
        ]);
        setCartCount(cart?.count ?? 0);
        setNotifCount(notifs?.unread ?? 0);
      } catch {
        /* counts are non critical */
      }
    }
    refreshCounts();
    window.addEventListener("bb:refresh-counts", refreshCounts);
    return () => window.removeEventListener("bb:refresh-counts", refreshCounts);
  }, [user]);

  async function logout() {
    setLoggingOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      setLoggingOut(false);
      router.push("/login");
      router.refresh();
    }
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/products?q=${encodeURIComponent(q.trim())}`);
  }

  const isBuyer = user && (user.role === "retailer" || user.role === "wholesaler");
  const isSeller = user && (user.role === "manufacturer" || user.role === "admin");

  return (
    <header className="sticky top-0 z-40 border-b border-graphite-3 bg-charcoal/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald font-display text-lg font-extrabold text-charcoal">
            B
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-ivory">
            BULK<span className="text-emerald">BRIDGE</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-graphite-2 text-emerald"
                    : "text-ivory-dim hover:bg-graphite-2 hover:text-ivory"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <form onSubmit={submitSearch} role="search" className="ml-auto hidden max-w-sm flex-1 md:block">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search products, SKUs, suppliers"
              placeholder="Search products, SKUs, suppliers…"
              className="h-10 w-full rounded-lg border border-graphite-3 bg-graphite/60 pr-3 pl-9 text-sm text-ivory placeholder:text-ivory-mute/70 focus:border-emerald focus:outline-none"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          {user && (
            <>
              <Link
                href="/notifications"
                className="relative rounded-lg p-2 text-ivory-dim transition hover:bg-graphite-2 hover:text-ivory"
                aria-label={notifCount > 0 ? `Notifications (${notifCount} unread)` : "Notifications"}
              >
                <Bell aria-hidden="true" className="h-5 w-5" />
                {notifCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-charcoal">
                    {notifCount > 9 ? "9+" : notifCount}
                  </span>
                )}
              </Link>
              {isBuyer && (
                <Link
                  href="/cart"
                  className="relative rounded-lg p-2 text-ivory-dim transition hover:bg-graphite-2 hover:text-ivory"
                  aria-label={cartCount > 0 ? `Cart (${cartCount} items)` : "Cart"}
                >
                  <ShoppingCart aria-hidden="true" className="h-5 w-5" />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-emerald px-1 text-[10px] font-bold text-charcoal">
                      {cartCount > 9 ? "9+" : cartCount}
                    </span>
                  )}
                </Link>
              )}
            </>
          )}

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuPath((v) => (v === pathname ? null : pathname))}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-lg border border-graphite-3 bg-graphite/60 py-1.5 pr-2 pl-2.5 transition hover:border-emerald/50"
              >
                <span className="grid h-7 w-7 place-items-center rounded-md bg-emerald/20 text-xs font-bold text-emerald">
                  {getInitials(displayEntityName(user))}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-[10rem] truncate text-xs font-semibold text-ivory">
                    {displayEntityName(user)}
                  </span>
                  <span className="block text-[10px] text-ivory-mute">{roleLabel(user.role)}</span>
                </span>
                <ChevronDown aria-hidden="true" className="h-4 w-4 text-ivory-mute" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuPath(null)} />
                  <div role="menu" className="absolute right-0 z-20 mt-2 w-64 animate-fade-up overflow-hidden rounded-xl border border-graphite-3 bg-graphite shadow-2xl">
                    <div className="border-b border-graphite-3 px-4 py-3">
                      <p className="truncate text-sm font-semibold text-ivory">{user.name}</p>
                      <p className="truncate text-xs text-ivory-mute">{user.email}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <Badge tone={user.verificationStatus === "verified" ? "emerald" : "warn"}>
                          {user.verificationStatus}
                        </Badge>
                        <Badge tone="neutral">{roleLabel(user.role)}</Badge>
                      </div>
                    </div>
                    <div className="p-1.5">
                      <MenuLink href={isSeller ? "/dashboard" : "/account"} icon={<LayoutDashboard className="h-4 w-4" />} label={isSeller ? "Supplier dashboard" : "My account"} />
                      {isBuyer && <MenuLink href="/orders" icon={<Package className="h-4 w-4" />} label="My orders" />}
                      {isBuyer && <MenuLink href="/account?tab=wishlist" icon={<Store className="h-4 w-4" />} label="Wishlist" />}
                      {user.role === "manufacturer" && (
                        <MenuLink href="/dashboard/products" icon={<Building2 className="h-4 w-4" />} label="My products" />
                      )}
                      {user.role === "admin" && (
                        <MenuLink href="/admin" icon={<LayoutDashboard className="h-4 w-4" />} label="Admin console" />
                      )}
                      <MenuLink href="/account" icon={<User className="h-4 w-4" />} label="Profile & settings" />
                      <MenuLink href="/support" icon={<Bell className="h-4 w-4" />} label="Support tickets" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={logout}
                        disabled={loggingOut}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-danger transition hover:bg-danger/10 disabled:opacity-60"
                      >
                        <LogOut aria-hidden="true" className="h-4 w-4" />
                        {loggingOut ? "Signing out…" : "Sign out"}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-ivory-dim transition hover:text-emerald"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-emerald px-4 py-2 text-sm font-bold text-charcoal transition hover:bg-emerald-dark hover:text-ivory"
              >
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobilePath((v) => (v === pathname ? null : pathname))}
            aria-expanded={mobileNav}
            className="rounded-lg p-2 text-ivory-dim hover:bg-graphite-2 lg:hidden"
            aria-label="Toggle navigation"
          >
            {mobileNav ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileNav && (
        <div className="border-t border-graphite-3 bg-charcoal px-4 py-3 lg:hidden">
          <form onSubmit={submitSearch} role="search" className="mb-3 md:hidden">
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ivory-mute" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search marketplace products"
                placeholder="Search products…"
                className="h-10 w-full rounded-lg border border-graphite-3 bg-graphite/60 pr-3 pl-9 text-sm text-ivory focus:border-emerald focus:outline-none"
              />
            </div>
          </form>
          <nav aria-label="Mobile navigation" className="grid gap-1">
            {NAV.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-medium transition",
                    active
                      ? "bg-graphite-2 text-emerald"
                      : "text-ivory-dim hover:bg-graphite-2 hover:text-ivory"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}

function MenuLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ivory-dim transition hover:bg-graphite-2 hover:text-ivory"
    >
      {icon}
      {label}
    </Link>
  );
}
