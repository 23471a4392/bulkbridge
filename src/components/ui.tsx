"use client";

import Link from "next/link";
import {
  forwardRef,
  useEffect,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Loader2, Star, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* --------------------------------- Button --------------------------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "gold";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: ReactNode;
};

const VARIANTS: Record<string, string> = {
  primary:
    "bg-emerald text-charcoal hover:bg-emerald-dark hover:text-ivory shadow-[0_10px_30px_-14px_rgba(24,168,117,0.9)]",
  secondary: "bg-graphite-2 text-ivory hover:bg-graphite-3 border border-graphite-3",
  outline: "border border-graphite-3 text-ivory hover:border-emerald hover:text-emerald",
  ghost: "text-ivory-dim hover:bg-graphite-2 hover:text-ivory",
  danger: "bg-danger/15 text-danger border border-danger/40 hover:bg-danger hover:text-ivory",
  gold: "bg-gold text-charcoal hover:bg-[#c69b52]",
};

const SIZES: Record<string, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, icon, children, disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/70 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

export function LinkButton({
  href,
  className,
  variant = "primary",
  size = "md",
  children,
}: {
  href: string;
  className?: string;
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-150",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
    >
      {children}
    </Link>
  );
}

/* --------------------------------- Fields --------------------------------- */

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      {label && (
        <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold tracking-wide text-ivory-dim uppercase">
          {label}
          {required && <span className="text-emerald">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ivory-mute">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-danger">{error}</span>}
    </label>
  );
}

const CONTROL =
  "w-full rounded-lg border border-graphite-3 bg-charcoal/60 px-3 text-sm text-ivory placeholder:text-ivory-mute/60 transition focus:border-emerald focus:outline-none focus:ring-1 focus:ring-emerald/40 disabled:opacity-60";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(CONTROL, "h-10", className)} {...props} />;
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(CONTROL, "py-2 leading-relaxed", className)} {...props} />;
  }
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cn(CONTROL, "h-10 appearance-none pr-8", className)} {...props}>
        {children}
      </select>
    );
  }
);

/* ---------------------------------- Cards --------------------------------- */

export function Card({
  className,
  children,
  hover,
}: {
  className?: string;
  children: ReactNode;
  hover?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-graphite-3 bg-graphite/70 backdrop-blur-sm",
        hover && "card-hover",
        className
      )}
    >
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-xl font-bold text-ivory">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-ivory-mute">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* --------------------------------- Badges --------------------------------- */

const TONES: Record<string, string> = {
  emerald: "bg-emerald/15 text-emerald border-emerald/30",
  gold: "bg-gold/15 text-gold border-gold/30",
  neutral: "bg-graphite-3/60 text-ivory-dim border-graphite-3",
  danger: "bg-danger/15 text-danger border-danger/30",
  warn: "bg-warn/15 text-warn border-warn/30",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): keyof typeof TONES {
  const map: Record<string, keyof typeof TONES> = {
    pending: "warn",
    accepted: "emerald",
    processing: "gold",
    shipped: "gold",
    delivered: "emerald",
    rejected: "danger",
    cancelled: "danger",
    paid: "emerald",
    unpaid: "warn",
    refunded: "danger",
    verified: "emerald",
    approved: "emerald",
    open: "warn",
    in_progress: "gold",
    resolved: "emerald",
    closed: "neutral",
    requested: "warn",
    quoted: "gold",
    countered: "gold",
    archived: "neutral",
    suspended: "danger",
    low: "danger",
    instock: "emerald",
  };
  return map[status] ?? "neutral";
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge tone={statusTone(status)}>
      {label ?? status.replace(/_/g, " ")}
    </Badge>
  );
}

/* --------------------------------- Modal ---------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl", xl: "max-w-6xl" };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          "animate-fade-up w-full rounded-2xl border border-graphite-3 bg-graphite shadow-2xl",
          widths[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-graphite-3 px-5 py-4">
          <div>
            <h3 id={titleId} className="font-display text-lg font-bold text-ivory">
              {title}
            </h3>
            {description && (
              <p id={descriptionId} className="mt-0.5 text-sm text-ivory-mute">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ivory-mute transition hover:bg-graphite-2 hover:text-ivory focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/70"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-graphite-3 px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- Table ---------------------------------- */

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-graphite-3", className)}>
      <table className="w-full min-w-[640px] border-collapse text-sm">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-charcoal/70 text-[11px] tracking-wider text-ivory-mute uppercase">
      {children}
    </thead>
  );
}

export function TR({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        "border-t border-graphite-3/70 transition-colors hover:bg-graphite-2/60",
        onClick && "cursor-pointer",
        className
      )}
    >
      {children}
    </tr>
  );
}

export function TH({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={cn("px-4 py-3 text-left font-semibold", className)}>{children}</th>;
}

export function TD({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle text-ivory-dim", className)}>{children}</td>;
}

/* -------------------------------- Feedback -------------------------------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-hidden="true" className={cn("h-5 w-5 animate-spin text-emerald", className)} />;
}

export function Loading({ label = "Loading data…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-16 text-ivory-mute">
      <Spinner className="h-7 w-7" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
  icon,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-graphite-3 bg-charcoal/40 px-6 py-14 text-center">
      {icon && <div className="text-gold">{icon}</div>}
      <h3 className="font-display text-lg font-semibold text-ivory">{title}</h3>
      {message && <p className="max-w-md text-sm text-ivory-mute">{message}</p>}
      {action}
    </div>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.min(5, value)) : 0;
  return (
    <span
      role="img"
      aria-label={`${safeValue.toFixed(1)} out of 5 stars`}
      className="inline-flex items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden="true"
          style={{ width: size, height: size }}
          className={i <= Math.round(safeValue) ? "fill-gold text-gold" : "text-graphite-3"}
        />
      ))}
    </span>
  );
}

export function Stat({
  label,
  value,
  delta,
  icon,
  tone = "emerald",
}: {
  label: string;
  value: ReactNode;
  delta?: string;
  icon?: ReactNode;
  tone?: "emerald" | "gold" | "danger" | "neutral";
}) {
  const tones = {
    emerald: "text-emerald bg-emerald/10 border-emerald/25",
    gold: "text-gold bg-gold/10 border-gold/25",
    danger: "text-danger bg-danger/10 border-danger/25",
    neutral: "text-ivory-dim bg-graphite-2 border-graphite-3",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-ivory-mute uppercase">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-ivory">{value}</p>
          {delta && <p className="mt-1 text-xs text-emerald">{delta}</p>}
        </div>
        {icon && (
          <span className={cn("rounded-xl border p-2.5", tones[tone])}>{icon}</span>
        )}
      </div>
    </Card>
  );
}

/* ---------------------------------- Tabs ---------------------------------- */

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ key: string; label: string; badge?: number }>;
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 rounded-xl border border-graphite-3 bg-charcoal/50 p-1">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            "rounded-lg px-3.5 py-2 text-sm font-semibold transition",
            active === t.key
              ? "bg-emerald text-charcoal"
              : "text-ivory-dim hover:bg-graphite-2 hover:text-ivory"
          )}
        >
          {t.label}
          {typeof t.badge === "number" && t.badge > 0 && (
            <span
              className={cn(
                "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]",
                active === t.key ? "bg-charcoal/20 text-charcoal" : "bg-graphite-3 text-ivory-dim"
              )}
            >
              {t.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------- Pagination ------------------------------- */

export function Pagination({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={page <= 1}
        aria-label="Previous page"
        onClick={() => onPage(page - 1)}
      >
        Previous
      </Button>
      <span className="px-3 text-sm text-ivory-mute" aria-current="page">
        Page {page} of {pages}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={page >= pages}
        aria-label="Next page"
        onClick={() => onPage(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}

/* ------------------------------- Image box -------------------------------- */

export function Thumb({ src, alt, className }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-graphite-2 text-[10px] font-semibold tracking-wider text-ivory-mute uppercase",
          className
        )}
      >
        {alt.slice(0, 24)}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
      loading="lazy"
    />
  );
}
