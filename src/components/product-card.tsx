"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, ShoppingCart, GitCompareArrows, BadgeCheck, MapPin } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { Badge, Button, Stars, Thumb } from "@/components/ui";
import { cn, money } from "@/lib/utils";
import { useSession } from "@/lib/session-store";

export type CardProduct = {
  id: number;
  name: string;
  sku: string | null;
  imageUrl: string | null;
  unit: string;
  moq: number;
  price: number;
  gstRate: number;
  stock: number;
  ratingAvg: number;
  ratingCount: number;
  seller?: { id?: number; businessName?: string | null; name?: string; city?: string | null; verificationStatus?: string } | null;
  category?: { name?: string | null } | null;
};

export function ProductCard({
  product,
  compareSelected,
  onToggleCompare,
  wishlisted,
}: {
  product: CardProduct;
  compareSelected?: boolean;
  onToggleCompare?: (id: number) => void;
  wishlisted?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [liked, setLiked] = useState(Boolean(wishlisted));

  async function addToCart() {
    if (!user) {
      toast.info("Sign in required", "Create a buyer account to place wholesale orders.");
      router.push("/login?next=/products");
      return;
    }
    if (user.role === "manufacturer" || user.role === "admin") {
      toast.warning("Supplier account", "Manufacturers sell through quotations rather than the cart.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/cart", { method: "POST", body: { productId: product.id, quantity: product.moq } });
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.success("Added to cart", `${product.moq} ${product.unit} of ${product.name}.`);
    } catch (error) {
      toast.error("Could not add to cart", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleWishlist() {
    if (!user) {
      router.push("/login");
      return;
    }
    setSaving(true);
    try {
      if (liked) {
        await api(`/api/wishlist?productId=${product.id}`, { method: "DELETE" });
        setLiked(false);
        toast.info("Removed from wishlist", product.name);
      } else {
        await api("/api/wishlist", { method: "POST", body: { productId: product.id } });
        setLiked(true);
        toast.success("Saved to wishlist", product.name);
      }
    } catch (error) {
      toast.error("Wishlist update failed", error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  }

  const outOfStock = product.stock <= 0;

  return (
    <div className="card-hover group relative flex flex-col overflow-hidden rounded-2xl border border-graphite-3 bg-graphite/70">
      <Link href={`/products/${product.id}`} className="relative block aspect-[4/3] overflow-hidden bg-charcoal">
        <Thumb
          src={product.imageUrl}
          alt={product.name}
          className="h-full w-full transition duration-500 group-hover:scale-105"
        />
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {product.seller?.verificationStatus === "verified" && (
            <Badge tone="emerald">
              <BadgeCheck className="h-3 w-3" /> Verified supplier
            </Badge>
          )}
          {outOfStock && <Badge tone="danger">Out of stock</Badge>}
          {!outOfStock && product.stock <= 100 && <Badge tone="warn">Low stock</Badge>}
        </div>
      </Link>

      <div className="absolute top-2 right-2 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={toggleWishlist}
          disabled={saving}
          aria-pressed={liked}
          aria-label={liked ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          title={liked ? "Remove from wishlist" : "Save to wishlist"}
          className={cn(
            "grid h-8 w-8 place-items-center rounded-lg border backdrop-blur transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/70",
            liked
              ? "border-gold/60 bg-gold/20 text-gold"
              : "border-graphite-3 bg-charcoal/70 text-ivory-mute hover:text-gold"
          )}
        >
          <Heart aria-hidden="true" className={cn("h-4 w-4", liked && "fill-gold")} />
        </button>
        {onToggleCompare && (
          <button
            type="button"
            onClick={() => onToggleCompare(product.id)}
            aria-pressed={Boolean(compareSelected)}
            aria-label={
              compareSelected ? `Remove ${product.name} from comparison` : `Compare ${product.name}`
            }
            title={compareSelected ? "Remove from comparison" : "Add to comparison"}
            className={cn(
              "grid h-8 w-8 place-items-center rounded-lg border backdrop-blur transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald/70",
              compareSelected
                ? "border-emerald/60 bg-emerald/20 text-emerald"
                : "border-graphite-3 bg-charcoal/70 text-ivory-mute hover:text-emerald"
            )}
          >
            <GitCompareArrows aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {product.category?.name && (
          <p className="text-[11px] font-semibold tracking-wider text-gold uppercase">{product.category.name}</p>
        )}
        <Link href={`/products/${product.id}`} className="mt-1 line-clamp-2 font-display text-sm font-semibold text-ivory hover:text-emerald">
          {product.name}
        </Link>

        <Link
          href={product.seller?.id ? `/manufacturers/${product.seller.id}` : "/manufacturers"}
          className="mt-1.5 flex items-center gap-1 text-xs text-ivory-mute hover:text-ivory"
        >
          <span className="truncate">{product.seller?.businessName ?? product.seller?.name ?? "BULKBRIDGE supplier"}</span>
          {product.seller?.city && (
            <span className="flex shrink-0 items-center gap-0.5">
              <MapPin aria-hidden="true" className="h-3 w-3" />
              {product.seller.city}
            </span>
          )}
        </Link>

        <div className="mt-2 flex items-center gap-2">
          <Stars value={product.ratingAvg} />
          <span className="text-xs text-ivory-mute">
            {product.ratingCount > 0 ? product.ratingAvg.toFixed(1) : "New"} ({product.ratingCount})
          </span>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2 border-t border-graphite-3 pt-3">
          <div>
            <p className="font-display text-lg font-bold text-emerald">{money(product.price)}</p>
            <p className="text-[11px] text-ivory-mute">
              per {product.unit} · MOQ {product.moq} · +{product.gstRate}% GST
            </p>
          </div>
        </div>

        <Button
          className="mt-3 w-full"
          size="sm"
          variant={outOfStock ? "secondary" : "primary"}
          disabled={outOfStock || saving}
          loading={saving}
          onClick={addToCart}
          icon={<ShoppingCart className="h-4 w-4" />}
        >
          {outOfStock ? "Unavailable" : `Add ${product.moq} to cart`}
        </Button>
      </div>
    </div>
  );
}
