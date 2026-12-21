"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Building2, ShieldCheck, Store, Truck, Warehouse } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { setSessionUser } from "@/lib/session-store";
import type { PublicUser } from "@/lib/auth";
import { Button, Card, Field, Input, Textarea } from "@/components/ui";
import { homeForRole } from "@/lib/safe-redirect";
import { isSafeWebsiteUrl, isValidGstin, normalizeGstin } from "@/lib/validators";

const ROLES = [
  {
    value: "manufacturer",
    label: "Manufacturer",
    icon: Warehouse,
    text: "Publish products, set MOQ and bulk slabs, accept orders and negotiate quotations.",
  },
  {
    value: "wholesaler",
    label: "Wholesaler",
    icon: Truck,
    text: "Source from many factories, compare supplier pricing and buy in large volumes.",
  },
  {
    value: "retailer",
    label: "Retailer",
    icon: Store,
    text: "Stock your store or webshop with verified wholesale products and fast reorders.",
  },
];

type Form = {
  role: string;
  name: string;
  email: string;
  password: string;
  confirm: string;
  businessName: string;
  gstin: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  bio: string;
};

const EMPTY: Form = {
  role: "retailer",
  name: "",
  email: "",
  password: "",
  confirm: "",
  businessName: "",
  gstin: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  bio: "",
};

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  }

  function validateStep1() {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email address";
    if (form.password.length < 8) e.password = "Minimum 8 characters";
    if (!/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password))
      e.password = "Include at least one capital letter and one number";
    if (form.password !== form.confirm) e.confirm = "Passwords do not match";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateStep2() {
    const e: Record<string, string> = {};
    if (form.businessName.trim().length < 2) e.businessName = "Business name is required";
    if (form.gstin.trim() && !isValidGstin(form.gstin))
      e.gstin = "GSTIN must be exactly 15 alphanumeric characters";
    if (form.phone.replace(/\D/g, "").length < 6) e.phone = "Enter a valid phone number";
    if (form.website.trim() && !isSafeWebsiteUrl(form.website))
      e.website = "Website must start with http:// or https://";
    if (form.city.trim().length < 2) e.city = "City is required";
    if (form.state.trim().length < 2) e.state = "State is required";
    if (form.postalCode.trim() && !/^[0-9]{5,10}$/.test(form.postalCode.trim()))
      e.postalCode = "Enter a valid postal code";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validateStep1() || !validateStep2()) {
      setStep(2);
      toast.error("Check the highlighted fields", "Some required details are missing or invalid.");
      return;
    }
    setLoading(true);
    setServerError(null);
    try {
      const res = await api<{ user: PublicUser }>("/api/auth/register", {
        method: "POST",
        body: {
          role: form.role,
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          businessName: form.businessName.trim(),
          gstin: normalizeGstin(form.gstin),
          phone: form.phone.trim(),
          website: form.website.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postalCode: form.postalCode.trim(),
          bio: form.bio.trim(),
        },
      });
      setSessionUser(res.user);
      toast.success(
        "Account created",
        res.user.role === "retailer"
          ? "Start sourcing immediately."
          : "Your business is pending administrator verification."
      );
      router.push(homeForRole(res.user.role));
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed";
      setServerError(message);
      toast.error("Registration failed", message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid-noise min-h-[calc(100vh-4rem)] px-4 py-12">
      <div className="mx-auto max-w-4xl">
        <div className="text-center">
          <h1 className="font-display text-3xl font-extrabold text-ivory sm:text-4xl">
            Register your business on <span className="text-emerald">BULKBRIDGE</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-ivory-dim">
            Choose the role that matches your business. Manufacturers and wholesalers go through a
            verification step before they can transact at full limits.
          </p>
        </div>

        <form onSubmit={submit} className="mt-8 space-y-6">
          <Card className="p-5">
            <p className="text-[11px] font-semibold tracking-widest text-ivory-mute uppercase">Step 1 · Account type</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={form.role === r.value}
                  onClick={() => set("role", r.value)}
                  className={`rounded-xl border p-4 text-left transition ${
                    form.role === r.value
                      ? "border-emerald bg-emerald/10"
                      : "border-graphite-3 bg-charcoal/40 hover:border-gold/50"
                  }`}
                >
                  <r.icon aria-hidden="true" className={`h-5 w-5 ${form.role === r.value ? "text-emerald" : "text-gold"}`} />
                  <p className="mt-3 font-display text-sm font-bold text-ivory">{r.label}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ivory-mute">{r.text}</p>
                </button>
              ))}
            </div>
            {form.role !== "retailer" && (
              <p className="mt-4 flex items-start gap-2 rounded-lg border border-gold/30 bg-gold/10 p-3 text-xs text-gold">
                <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                {form.role === "manufacturer"
                  ? "Manufacturers must be verified by an administrator before products can be published. You can build your catalogue immediately after registration."
                  : "Wholesaler accounts are verified before bulk purchase limits are lifted."}
              </p>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-widest text-ivory-mute uppercase">
                Step {step} · {step === 1 ? "Sign-in details" : "Business profile"}
              </p>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setStep(step === 1 ? 2 : 1)}>
                  {step === 1 ? "Go to business details" : "Back to sign-in details"}
                </Button>
              </div>
            </div>

            {step === 1 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Full name" required error={errors.name}>
                  <Input autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Rohan Mehta" />
                </Field>
                <Field label="Work email" required error={errors.email}>
                  <Input type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@company.com" />
                </Field>
                <Field label="Password" required error={errors.password} hint="Minimum 8 characters, one capital letter and one number.">
                  <Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} />
                </Field>
                <Field label="Confirm password" required error={errors.confirm}>
                  <Input type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => set("confirm", e.target.value)} />
                </Field>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Business / trade name" required error={errors.businessName}>
                  <Input autoComplete="organization" value={form.businessName} onChange={(e) => set("businessName", e.target.value)} placeholder="Nextron Electronics Pvt Ltd" />
                </Field>
                <Field label="GSTIN" error={errors.gstin} hint="15 characters, e.g. 27AABCN1234K1Z5">
                  <Input value={form.gstin} onChange={(e) => set("gstin", normalizeGstin(e.target.value))} maxLength={15} placeholder="27AABCN1234K1Z5" />
                </Field>
                <Field label="Phone" required error={errors.phone}>
                  <Input type="tel" autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98200 44112" />
                </Field>
                <Field label="Website" error={errors.website}>
                  <Input type="url" autoComplete="url" value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://company.com" />
                </Field>
                <Field label="City" required error={errors.city}>
                  <Input autoComplete="address-level2" value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Pune" />
                </Field>
                <Field label="State" required error={errors.state}>
                  <Input autoComplete="address-level1" value={form.state} onChange={(e) => set("state", e.target.value)} placeholder="Maharashtra" />
                </Field>
                <Field label="Postal code" error={errors.postalCode}>
                  <Input autoComplete="postal-code" value={form.postalCode} onChange={(e) => set("postalCode", e.target.value)} placeholder="411019" />
                </Field>
                <Field label="Registered address">
                  <Input autoComplete="street-address" value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Plot 42, MIDC Industrial Area" />
                </Field>
                <Field label="About your business" className="sm:col-span-2">
                  <Textarea rows={3} value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="What do you manufacture or distribute? Certifications, capacity, key markets…" />
                </Field>
              </div>
            )}

            {serverError && (
              <p role="alert" className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger">
                {serverError}
              </p>
            )}
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ivory-mute">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-emerald hover:underline">
                Sign in instead
              </Link>
            </p>
            <div className="flex gap-2">
              {step === 1 ? (
                <Button type="button" size="lg" onClick={() => (validateStep1() ? setStep(2) : undefined)}>
                  Continue
                </Button>
              ) : (
                <>
                  <Button type="button" size="lg" variant="ghost" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button type="submit" size="lg" loading={loading} icon={<Building2 className="h-4 w-4" />}>
                    Create account
                  </Button>
                </>
              )}
            </div>
          </div>

        </form>
      </div>
    </main>
  );
}
