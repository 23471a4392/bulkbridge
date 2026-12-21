import Link from "next/link";
import { ShieldCheck, Truck, BadgeIndianRupee, Headset } from "lucide-react";

const PILLARS = [
  { icon: ShieldCheck, title: "Verified businesses", text: "GSTIN and document checks before a supplier can list." },
  { icon: BadgeIndianRupee, title: "GST-ready invoicing", text: "Every order produces a tax-compliant invoice download." },
  { icon: Truck, title: "Managed shipping", text: "Tracking numbers, carrier events and delivery SLAs." },
  { icon: Headset, title: "Trade support desk", text: "Ticketing with priority routing to platform admins." },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-graphite-3 bg-charcoal">
      <div className="mx-auto max-w-[1400px] px-4 py-14 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald font-display text-lg font-extrabold text-charcoal">
                B
              </span>
              <span className="font-display text-lg font-extrabold text-ivory">
                BULK<span className="text-emerald">BRIDGE</span>
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ivory-mute">
              A full-stack B2B wholesale marketplace connecting verified manufacturers with
              wholesalers and retailers — wholesale tiers, negotiated quotations, GST invoicing,
              shipping and payments in one platform.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-lg border border-graphite-3 px-3 py-1.5 text-xs text-ivory-dim">
                Next.js + React
              </span>
              <span className="rounded-lg border border-graphite-3 px-3 py-1.5 text-xs text-ivory-dim">
                REST API
              </span>
              <span className="rounded-lg border border-graphite-3 px-3 py-1.5 text-xs text-ivory-dim">
                PostgreSQL
              </span>
              <span className="rounded-lg border border-graphite-3 px-3 py-1.5 text-xs text-ivory-dim">
                JWT + bcrypt
              </span>
            </div>
          </div>

          <FooterCol
            title="Marketplace"
            links={[
              { href: "/products", label: "Browse products" },
              { href: "/manufacturers", label: "Find suppliers" },
              { href: "/categories", label: "Categories" },
              { href: "/quotations", label: "Request a quote" },
            ]}
          />
          <FooterCol
            title="Account"
            links={[
              { href: "/login", label: "Sign in" },
              { href: "/register", label: "Register a business" },
              { href: "/account", label: "Profile & addresses" },
              { href: "/support", label: "Support tickets" },
            ]}
          />
          <FooterCol
            title="Platform"
            links={[
              { href: "/dashboard", label: "Supplier dashboard" },
              { href: "/admin", label: "Admin console" },
              { href: "/orders", label: "Order tracking" },
              { href: "/api/health", label: "API health" },
              { href: "/api/download-zip", label: "Download source ZIP" },
            ]}
          />
        </div>

        <div className="mt-12 grid gap-4 border-t border-graphite-3 pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p) => (
            <div key={p.title} className="flex gap-3">
              <p.icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald" />
              <div>
                <p className="text-sm font-semibold text-ivory">{p.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ivory-mute">{p.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-graphite-3 pt-6 text-xs text-ivory-mute sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} BULKBRIDGE Technologies. All rights reserved.</p>
          <p>Simulated payment gateway — no real money is transferred.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: Array<{ href: string; label: string }> }) {
  return (
    <nav aria-label={`${title} links`}>
      <h2 className="font-display text-sm font-bold tracking-wider text-gold uppercase">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            {l.href.startsWith("/api/") ? (
              <a
                href={l.href}
                download={l.href.includes("download-zip") ? "bulkbridge-source.zip" : undefined}
                className="text-sm text-ivory-mute transition hover:text-emerald"
              >
                {l.label}
              </a>
            ) : (
              <Link href={l.href} className="text-sm text-ivory-mute transition hover:text-emerald">
                {l.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
