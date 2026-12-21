"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CreditCard, Landmark, Minus, Plus, ShoppingBag, Smartphone, Trash2, Wallet } from "lucide-react";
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
  Thumb,
} from "@/components/ui";
import { validatePaymentPayload, type PaymentMethod } from "@/lib/payment-validation";
import { money, round2 } from "@/lib/utils";

type Line = {
  id: number;
  quantity: number;
  unitPrice: number;
  taxable: number;
  gst: number;
  lineTotal: number;
  issues: string[];
  product: { id: number; name: string; sku: string | null; imageUrl: string | null; unit: string; moq: number; stock: number; gstRate: number };
  seller: { id: number; businessName: string | null; name: string; verified: boolean };
};
type Group = { sellerId: number; sellerName: string; lines: Line[]; subtotal: number; gst: number; shipping: number; total: number; blocked: boolean };
type Cart = { lines: Line[]; sellerGroups: Group[]; totals: { subtotal: number; gst: number; shipping: number; total: number; units: number } };
type Address = { id: number; label: string; name: string; phone: string; line1: string; line2: string | null; city: string; state: string; postalCode: string; isDefault: boolean };

const METHODS: Array<{ value: PaymentMethod; label: string; icon: typeof Smartphone; hint: string }> = [
  { value: "upi", label: "UPI", icon: Smartphone, hint: "Pay with any UPI ID" },
  { value: "card", label: "Card", icon: CreditCard, hint: "Visa, Mastercard, RuPay" },
  { value: "netbanking", label: "Net banking", icon: Landmark, hint: "All major Indian banks" },
  { value: "wallet", label: "Wallet", icon: Wallet, hint: "BULKBRIDGE trade wallet" },
  { value: "credit", label: "Trade credit", icon: ShoppingBag, hint: "Pay in 30 days (verified buyers)" },
];

export default function CartPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, loading: sessionLoading, start } = useSession();
  const [cartState, setCartState] = useState<{
    userId: number;
    cart: Cart | null;
    addresses: Address[];
  } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [placing, setPlacing] = useState(false);
  const [addressId, setAddressId] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [notes, setNotes] = useState("");
  const [pay, setPay] = useState({ upiId: "", cardNumber: "", cardName: "", cardExpiry: "", cardCvv: "", bank: "" });
  const [newAddress, setNewAddress] = useState({ name: "", phone: "", line1: "", city: "", state: "", postalCode: "", label: "Shipping", saveAddress: true });
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBuyer = Boolean(user && user.role !== "manufacturer" && user.role !== "admin");

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (!user || !isBuyer) return;
    let mounted = true;
    Promise.all([
      api<Cart>("/api/cart"),
      api<{ items: Address[] }>("/api/addresses"),
    ])
      .then(([c, a]) => {
        if (!mounted) return;
        setCartState({ userId: user.id, cart: c, addresses: a.items });
        const def = a.items.find((x) => x.isDefault) ?? a.items[0];
        setAddressId((prev) => prev || (def ? String(def.id) : ""));
        setUseNewAddress(a.items.length === 0);
        if (a.items.length === 0) {
          setNewAddress((n) => ({
            ...n,
            name: user.name,
            phone: user.phone ?? "",
            line1: user.address ?? "",
            city: user.city ?? "",
            state: user.state ?? "",
            postalCode: user.postalCode ?? "",
          }));
        }
      })
      .catch((e) => {
        if (!mounted) return;
        setCartState({ userId: user.id, cart: null, addresses: [] });
        toast.error("Could not load cart", e instanceof Error ? e.message : undefined);
      });
    return () => {
      mounted = false;
    };
  }, [user, isBuyer, toast]);

  const activeCart = isBuyer && user && cartState?.userId === user.id ? cartState : null;
  const loading = isBuyer && !activeCart;
  const cart = activeCart ? activeCart.cart : null;
  const addresses = activeCart ? activeCart.addresses : [];

  async function updateQty(itemId: number, quantity: number) {
    setBusyId(itemId);
    try {
      const next = await api<Cart>("/api/cart", { method: "PATCH", body: { itemId, quantity } });
      setCartState((prev) => (prev ? { ...prev, cart: next } : prev));
      window.dispatchEvent(new Event("bb:refresh-counts"));
    } catch (e) {
      toast.error("Quantity not updated", e instanceof Error ? e.message : undefined);
    } finally {
      setBusyId(null);
    }
  }

  async function removeLine(itemId: number) {
    setBusyId(itemId);
    try {
      const next = await api<Cart>(`/api/cart?itemId=${itemId}`, { method: "DELETE" });
      setCartState((prev) => (prev ? { ...prev, cart: next } : prev));
      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.info("Removed from cart");
    } catch (e) {
      toast.error("Could not remove item", e instanceof Error ? e.message : undefined);
    } finally {
      setBusyId(null);
    }
  }

  async function placeOrder() {
    setError(null);
    if (!cart || !cart.lines.length) return setError("Your cart is empty.");
    if (cart.sellerGroups.some((g) => g.blocked))
      return setError("Resolve the highlighted issues (MOQ, stock or approval) before checking out.");

    const paymentCheck = validatePaymentPayload({ method, ...pay });
    if (!paymentCheck.ok) return setError(paymentCheck.error);

    const payload: Record<string, unknown> = { paymentMethod: method, notes: notes.trim() };
    if (useNewAddress) {
      const cleanedAddress = {
        ...newAddress,
        label: newAddress.label.trim() || "Shipping",
        name: newAddress.name.trim(),
        phone: newAddress.phone.trim(),
        line1: newAddress.line1.trim(),
        city: newAddress.city.trim(),
        state: newAddress.state.trim(),
        postalCode: newAddress.postalCode.trim(),
      };
      if (
        !cleanedAddress.name ||
        !cleanedAddress.phone ||
        !cleanedAddress.line1 ||
        !cleanedAddress.city ||
        !cleanedAddress.state ||
        !/^[0-9]{5,10}$/.test(cleanedAddress.postalCode)
      )
        return setError("Complete the shipping address with a valid postal code.");
      payload.address = cleanedAddress;
    } else {
      if (!addressId) return setError("Select a delivery address.");
      payload.addressId = Number(addressId);
    }

    setPlacing(true);
    try {
      const res = await api<{ orders: Array<{ id: number; orderNumber: string; total: number }>; grandTotal: number }>("/api/orders", {
        method: "POST",
        body: payload,
      });

      // Simulated gateway capture — pay every order that was just created.
      if (method !== "credit") {
        for (const o of res.orders) {
          await api("/api/payments", {
            method: "POST",
            body: {
              orderId: o.id,
              method,
              mode: "simulated",
              upiId: pay.upiId || undefined,
              cardNumber: pay.cardNumber || undefined,
              cardName: pay.cardName || undefined,
              cardExpiry: pay.cardExpiry || undefined,
              cardCvv: pay.cardCvv || undefined,
              bank: pay.bank || undefined,
            },
          });
        }
      }

      window.dispatchEvent(new Event("bb:refresh-counts"));
      toast.success(
        `${res.orders.length} order${res.orders.length > 1 ? "s" : ""} placed`,
        `Total ${money(res.grandTotal)}. Suppliers have been notified for acceptance.`
      );
      router.push(`/orders/${res.orders[0].id}?placed=1`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Checkout failed";
      setError(message);
      toast.error("Checkout failed", message);
    } finally {
      setPlacing(false);
    }
  }

  if (sessionLoading) return <main className="mx-auto max-w-[1400px] px-4 py-16"><Loading label="Checking your session…" /></main>;

  if (!user)
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          icon={<ShoppingBag className="h-8 w-8" />}
          title="Sign in to view your cart"
          message="Carts are stored against your business account in the database, so your items are waiting after you sign in."
          action={<Link href="/login?next=/cart" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Sign in</Link>}
        />
      </main>
    );

  if (user.role === "manufacturer" || user.role === "admin")
    return (
      <main className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          title="Supplier accounts do not use the cart"
          message="Manufacturers sell through the catalogue and quotations; administrators monitor orders from the console."
          action={<Link href="/dashboard" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 text-sm font-bold text-charcoal">Open dashboard</Link>}
        />
      </main>
    );

  if (loading) return <main className="mx-auto max-w-[1400px] px-4 py-16"><Loading label="Loading cart…" /></main>;

  const empty = !cart || cart.lines.length === 0;

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold text-ivory">Cart &amp; checkout</h1>
      <p className="mt-1 text-sm text-ivory-mute">
        Orders are split automatically by supplier — each supplier accepts and ships separately.
      </p>

      {empty ? (
        <div className="mt-8">
          <EmptyState
            icon={<ShoppingBag className="h-8 w-8" />}
            title="Your cart is empty"
            message="Browse verified manufacturer catalogues and add products at wholesale quantities."
            action={<Link href="/products" className="inline-flex h-10 items-center rounded-lg bg-emerald px-5 font-display text-sm font-bold text-charcoal">Start sourcing</Link>}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            {cart!.sellerGroups.map((g) => (
              <Card key={g.sellerId} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-graphite-3 bg-charcoal/40 px-4 py-3">
                  <p className="font-display text-sm font-bold text-ivory">{g.sellerName}</p>
                  <div className="flex items-center gap-2">
                    {g.blocked && <Badge tone="danger">Action needed</Badge>}
                    <Badge tone="neutral">{g.lines.length} line{g.lines.length > 1 ? "s" : ""}</Badge>
                  </div>
                </div>

                <div className="divide-y divide-graphite-3">
                  {g.lines.map((line) => (
                    <div key={line.id} className="flex flex-wrap gap-4 p-4">
                      <Link href={`/products/${line.product.id}`} className="shrink-0">
                        <Thumb src={line.product.imageUrl} alt={line.product.name} className="h-20 w-20 rounded-lg border border-graphite-3" />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`/products/${line.product.id}`} className="font-display text-sm font-semibold text-ivory hover:text-emerald">
                          {line.product.name}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-ivory-mute">
                          {line.product.sku} · {money(line.unitPrice)}/{line.product.unit} · GST {line.product.gstRate}%
                        </p>
                        {line.issues.map((issue) => (
                          <p key={issue} className="mt-1 text-[11px] font-medium text-danger">• {issue}</p>
                        ))}

                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-1 rounded-lg border border-graphite-3 bg-charcoal/60 p-1">
                            <button type="button" onClick={() => updateQty(line.id, Math.max(line.product.moq, line.quantity - Math.max(1, line.product.moq)))} disabled={busyId === line.id || line.quantity <= line.product.moq} className="grid h-7 w-7 place-items-center rounded-md text-ivory-dim hover:bg-graphite-2 disabled:opacity-40" aria-label="Decrease">
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-14 text-center text-sm font-semibold text-ivory">{line.quantity}</span>
                            <button type="button" onClick={() => updateQty(line.id, Math.min(line.product.stock, line.quantity + Math.max(1, line.product.moq)))} disabled={busyId === line.id || line.quantity >= line.product.stock} className="grid h-7 w-7 place-items-center rounded-md text-ivory-dim hover:bg-graphite-2 disabled:opacity-40" aria-label="Increase">
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-xs text-ivory-mute">MOQ {line.product.moq} · {line.product.stock} in stock</span>
                          <button type="button" onClick={() => removeLine(line.id)} disabled={busyId === line.id} className="ml-auto flex items-center gap-1 text-xs font-semibold text-danger hover:underline disabled:opacity-50">
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-base font-bold text-emerald">{money(line.lineTotal)}</p>
                        <p className="text-[11px] text-ivory-mute">incl. {money(line.gst)} GST</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-between gap-2 border-t border-graphite-3 bg-charcoal/30 px-4 py-3 text-xs text-ivory-mute">
                  <span>Supplier subtotal {money(g.subtotal)} + GST {money(g.gst)} + freight {g.shipping === 0 ? "FREE" : money(g.shipping)}</span>
                  <span className="font-semibold text-ivory">{money(g.total)}</span>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-5">
            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-ivory">Delivery address</h2>
              {addresses.length > 0 && (
                <div className="mt-3 space-y-2">
                  {addresses.map((a) => (
                    <label key={a.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${!useNewAddress && addressId === String(a.id) ? "border-emerald bg-emerald/10" : "border-graphite-3 hover:border-gold/40"}`}>
                      <input type="radio" name="address" checked={!useNewAddress && addressId === String(a.id)} onChange={() => { setAddressId(String(a.id)); setUseNewAddress(false); }} className="mt-1 accent-[#18A875]" />
                      <span className="min-w-0 text-xs">
                        <span className="flex items-center gap-2">
                          <strong className="text-sm text-ivory">{a.label}</strong>
                          {a.isDefault && <Badge tone="emerald">Default</Badge>}
                        </span>
                        <span className="mt-1 block text-ivory-dim">{a.name} · {a.phone}</span>
                        <span className="block text-ivory-mute">{a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.postalCode}</span>
                      </span>
                    </label>
                  ))}
                  <button type="button" onClick={() => setUseNewAddress(true)} className={`text-xs font-semibold ${useNewAddress ? "text-emerald" : "text-gold hover:underline"}`}>
                    {useNewAddress ? "Using a new address" : "+ Use a different address"}
                  </button>
                </div>
              )}

              {useNewAddress && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field label="Label"><Input value={newAddress.label} onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })} /></Field>
                  <Field label="Recipient" required><Input value={newAddress.name} onChange={(e) => setNewAddress({ ...newAddress, name: e.target.value })} /></Field>
                  <Field label="Phone" required><Input value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} /></Field>
                  <Field label="Postal code" required><Input value={newAddress.postalCode} onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })} /></Field>
                  <Field label="Address line" className="sm:col-span-2" required><Input value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} /></Field>
                  <Field label="City" required><Input value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} /></Field>
                  <Field label="State" required><Input value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} /></Field>
                  <label className="flex items-center gap-2 text-xs text-ivory-dim sm:col-span-2">
                    <input type="checkbox" checked={newAddress.saveAddress} onChange={(e) => setNewAddress({ ...newAddress, saveAddress: e.target.checked })} className="accent-[#18A875]" />
                    Save this address to my account
                  </label>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-ivory">Payment method</h2>
              <p className="mt-1 text-[11px] text-ivory-mute">
                Gateway runs in simulated mode — no PSP credentials are configured, so no real money moves.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {METHODS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={method === m.value}
                    onClick={() => setMethod(m.value)}
                    className={`flex items-start gap-2 rounded-xl border p-3 text-left transition ${method === m.value ? "border-emerald bg-emerald/10" : "border-graphite-3 hover:border-gold/40"}`}
                  >
                    <m.icon aria-hidden="true" className={`mt-0.5 h-4 w-4 ${method === m.value ? "text-emerald" : "text-ivory-mute"}`} />
                    <span>
                      <span className="block text-xs font-semibold text-ivory">{m.label}</span>
                      <span className="block text-[10px] text-ivory-mute">{m.hint}</span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-3">
                {method === "upi" && (
                  <Field label="UPI ID" required><Input value={pay.upiId} onChange={(e) => setPay({ ...pay, upiId: e.target.value })} placeholder="business@okbank" /></Field>
                )}
                {method === "card" && (
                  <>
                    <Field label="Card number" required><Input value={pay.cardNumber} onChange={(e) => setPay({ ...pay, cardNumber: e.target.value })} placeholder="4242 4242 4242 4242" inputMode="numeric" /></Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Name on card" required><Input value={pay.cardName} onChange={(e) => setPay({ ...pay, cardName: e.target.value })} /></Field>
                      <Field label="Expiry" required><Input value={pay.cardExpiry} onChange={(e) => setPay({ ...pay, cardExpiry: e.target.value })} placeholder="09/29" /></Field>
                    </div>
                    <Field label="CVV" required><Input type="password" value={pay.cardCvv} onChange={(e) => setPay({ ...pay, cardCvv: e.target.value })} placeholder="123" maxLength={4} /></Field>
                  </>
                )}
                {method === "netbanking" && (
                  <Field label="Bank" required>
                    <Select value={pay.bank} onChange={(e) => setPay({ ...pay, bank: e.target.value })}>
                      <option value="">Select your bank</option>
                      {["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra", "Punjab National Bank"].map((b) => <option key={b} value={b}>{b}</option>)}
                    </Select>
                  </Field>
                )}
                {method === "credit" && (
                  <p className="rounded-lg border border-gold/30 bg-gold/10 p-3 text-xs text-gold">
                    Trade credit places the order with payment status <strong>unpaid</strong>. You can settle it later from the order page.
                  </p>
                )}
                <Field label="Order notes for the supplier">
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery window, packaging instructions…" />
                </Field>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-base font-bold text-ivory">Order summary</h2>
              <div className="mt-3 space-y-1.5 text-sm">
                <SummaryRow label={`Units (${cart!.totals.units})`} value={money(cart!.totals.subtotal)} />
                <SummaryRow label="GST (per item rate)" value={money(cart!.totals.gst)} />
                <SummaryRow label="Freight & handling" value={cart!.totals.shipping === 0 ? "FREE" : money(cart!.totals.shipping)} />
                <div className="mt-2 flex items-center justify-between border-t border-graphite-3 pt-3">
                  <span className="font-display text-sm font-bold text-ivory">Grand total</span>
                  <span className="font-display text-xl font-extrabold text-gold">{money(cart!.totals.total)}</span>
                </div>
                <p className="text-[11px] text-ivory-mute">
                  {cart!.sellerGroups.length} supplier order{cart!.sellerGroups.length > 1 ? "s" : ""} will be created ·
                  GST credit available on invoice · Freight free above {money(250000)}
                </p>
              </div>

              {error && <p role="alert" className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger">{error}</p>}

              <Button size="lg" className="mt-4 w-full" loading={placing} onClick={placeOrder} disabled={cart!.sellerGroups.every((g) => g.blocked)}>
                Place {cart!.sellerGroups.length} order{cart!.sellerGroups.length > 1 ? "s" : ""} · {money(cart!.totals.total)}
              </Button>
              <p className="mt-2 text-center text-[11px] text-ivory-mute">
                Estimated total after tier pricing: {money(round2(cart!.totals.total))}. By placing this order you agree to the supplier terms.
              </p>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-ivory-mute">{label}</span>
      <span className="font-semibold text-ivory-dim">{value}</span>
    </div>
  );
}
