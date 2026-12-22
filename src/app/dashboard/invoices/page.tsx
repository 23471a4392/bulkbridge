"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileDown, FileText, Printer } from "lucide-react";
import { api } from "@/lib/client-api";
import { useToast } from "@/components/providers";
import { useSession } from "@/lib/session-store";
import { DashboardShell } from "@/components/dashboard-shell";
import { Button, Card, EmptyState, Loading, Select, Stat, StatusBadge, Table, TD, TH, THead, TR } from "@/components/ui";
import { formatDate, money } from "@/lib/utils";
import { toCsvString } from "@/lib/csv-export";

type Order = {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  gstAmount: number;
  subtotal: number;
  createdAt: string;
  buyer: { businessName: string | null; name: string } | null;
  seller: { businessName: string | null; name: string } | null;
};

export default function InvoicesPage() {
  const toast = useToast();
  const { user } = useSession();
  const [invoiceState, setInvoiceState] = useState<{ key: string; items: Order[] } | null>(null);
  const [filter, setFilter] = useState("");

  const isSeller = user?.role === "manufacturer";
  const fetchKey = user ? `${user.id}:${isSeller ? "sell" : "buy"}:${filter}` : null;

  useEffect(() => {
    if (!user || !fetchKey) return;
    let mounted = true;
    api<{ items: Order[] }>("/api/orders", { params: { scope: isSeller ? "sell" : "buy", status: filter, limit: 50 } })
      .then((r) => {
        if (mounted) setInvoiceState({ key: fetchKey, items: r.items });
      })
      .catch((e) => {
        if (mounted) {
          setInvoiceState({ key: fetchKey, items: [] });
          toast.error("Could not load invoices", e instanceof Error ? e.message : undefined);
        }
      });
    return () => {
      mounted = false;
    };
  }, [user, fetchKey, isSeller, filter, toast]);

  const orders = fetchKey && invoiceState?.key === fetchKey ? invoiceState.items : [];
  const loading = Boolean(fetchKey) && invoiceState?.key !== fetchKey;

  function download(order: Order) {
    window.open(`/api/orders/${order.id}/invoice`, "_blank", "noopener,noreferrer");
  }
  function preview(order: Order) {
    window.open(`/api/orders/${order.id}/invoice?download=false`, "_blank", "noopener,noreferrer");
  }
  function exportCsv() {
    if (orders.length === 0) return;
    const counterpartyHeader = isSeller ? "Buyer" : "Supplier";
    const rows = orders.map((o) => {
      const counterparty = (isSeller ? o.buyer : o.seller)?.businessName ?? (isSeller ? o.buyer : o.seller)?.name ?? "";
      return [
        o.orderNumber,
        counterparty,
        o.createdAt,
        o.status,
        o.paymentStatus,
        o.subtotal.toFixed(2),
        o.gstAmount.toFixed(2),
        o.total.toFixed(2),
      ];
    });
    const csv = toCsvString(
      ["Invoice / Order", counterpartyHeader, "Date", "Order Status", "Payment Status", "Taxable (INR)", "GST (INR)", "Total (INR)"],
      rows
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bulkbridge-invoices-${filter || "all"}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Exported CSV", `${orders.length} ${orders.length === 1 ? "invoice" : "invoices"} downloaded`);
  }

  const totalInvoiced = orders.reduce((s, o) => s + o.total, 0);
  const totalGst = orders.reduce((s, o) => s + o.gstAmount, 0);
  const unpaid = orders.filter((o) => o.paymentStatus !== "paid").length;

  return (
    <DashboardShell
      title="Invoices"
      subtitle="GST-compliant tax invoices generated from real order data"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter invoices by order status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 w-44 text-xs"
          >
            <option value="">All orders</option>
            {["pending", "accepted", "processing", "shipped", "delivered", "rejected", "cancelled"].map((s) => (
              <option key={s} value={s}>{s.replace(/^\w/, (c) => c.toUpperCase())}</option>
            ))}
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={loading || orders.length === 0}
            onClick={exportCsv}
            icon={<FileDown className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Export CSV
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Invoices available" value={orders.length} icon={<FileText className="h-5 w-5" />} />
        <Stat label="Invoiced value" value={money(totalInvoiced)} icon={<FileDown className="h-5 w-5" />} tone="gold" />
        <Stat label="GST on invoices" value={money(totalGst)} delta={`${unpaid} awaiting payment`} icon={<FileText className="h-5 w-5" />} tone="neutral" />
      </div>

      {loading ? (
        <Loading label="Loading invoices…" />
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title="No invoices yet"
            message="Invoices are generated automatically for every order — both sides of the trade can download them."
            action={!isSeller ? <Link href="/products"><Button>Start sourcing</Button></Link> : undefined}
          />
        </div>
      ) : (
        <Card className="mt-6 overflow-hidden p-0">
          <Table className="rounded-none border-0">
            <THead>
              <TR>
                <TH>Invoice / order</TH>
                <TH>{isSeller ? "Buyer" : "Supplier"}</TH>
                <TH>Date</TH>
                <TH>Taxable</TH>
                <TH>GST</TH>
                <TH className="text-right">Total</TH>
                <TH>Payment</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <tbody>
              {orders.map((o) => (
                <TR key={o.id}>
                  <TD>
                    <Link href={`/orders/${o.id}`} className="font-semibold text-emerald hover:underline">{o.orderNumber}</Link>
                    <p className="text-[11px] text-ivory-mute capitalize">{o.status}</p>
                  </TD>
                  <TD className="max-w-[14rem] truncate">{(isSeller ? o.buyer : o.seller)?.businessName ?? (isSeller ? o.buyer : o.seller)?.name ?? "—"}</TD>
                  <TD className="text-xs">{formatDate(o.createdAt)}</TD>
                  <TD>{money(o.subtotal)}</TD>
                  <TD className="text-gold">{money(o.gstAmount)}</TD>
                  <TD className="text-right font-semibold text-ivory">{money(o.total)}</TD>
                  <TD><StatusBadge status={o.paymentStatus} /></TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => preview(o)} icon={<Printer className="h-3.5 w-3.5" />}>Preview</Button>
                      <Button size="sm" variant="outline" onClick={() => download(o)} icon={<FileDown className="h-3.5 w-3.5" />}>Download</Button>
                    </div>
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Card className="mt-6 p-4">
        <p className="text-xs leading-relaxed text-ivory-mute">
          Invoices include supplier and buyer GSTIN, HSN classification, per-line taxable value,
          CGST + SGST split, freight and the settlement reference from the payment gateway. Use
          <strong className="text-ivory"> Preview</strong> to print from the browser, or
          <strong className="text-ivory"> Download</strong> to save the HTML invoice for your records.
        </p>
      </Card>
    </DashboardShell>
  );
}
