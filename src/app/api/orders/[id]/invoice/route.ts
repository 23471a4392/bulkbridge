import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, orderItems, users } from "@/db/schema";
import { ApiError, paramId, requireUser, wrap } from "@/lib/api";
import { amountInWordsInr, computeGstTaxSplit, isInterstateSupply } from "@/lib/gst-invoice";
import { escapeHtml, safeDownloadFilename } from "@/lib/sanitize";
import { formatDate, num, round2 } from "@/lib/utils";

const esc = escapeHtml;

/** Returns a printable, GST-compliant tax invoice as an HTML document. */
export const GET = wrap(async (req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireUser();
  const download = req.nextUrl.searchParams.get("download") !== "false";

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) throw new ApiError("Order not found.", 404);
  if (me.role !== "admin" && order.buyerId !== me.id && order.sellerId !== me.id)
    throw new ApiError("You do not have access to this invoice.", 403);

  const [items, buyer, seller] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(users).where(eq(users.id, order.buyerId)).limit(1),
    db.select().from(users).where(eq(users.id, order.sellerId)).limit(1),
  ]);

  const b = buyer[0];
  const s = seller[0];
  const subtotal = num(order.subtotal);
  const gst = num(order.gstAmount);
  const shipping = num(order.shippingCost);
  const discount = num(order.discount);
  const total = num(order.total);

  const interstate = isInterstateSupply({
    sellerGstin: s?.gstin,
    buyerGstin: b?.gstin,
    sellerState: s?.state,
    buyerState: order.shipState ?? b?.state,
  });
  const taxSplit = computeGstTaxSplit(gst, interstate);
  const amountInWords = amountInWordsInr(total);

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>Tax Invoice ${esc(order.orderNumber)} — BULKBRIDGE</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #171a19; background: #fff; margin: 0; padding: 32px; }
  .sheet { max-width: 900px; margin: 0 auto; border: 1px solid #d9d5c9; }
  .head { display: flex; justify-content: space-between; gap: 24px; padding: 28px; background: #171a19; color: #f3f0e8; }
  .brand { font-size: 26px; font-weight: 800; letter-spacing: -0.5px; }
  .brand span { color: #18a875; }
  .tag { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #d6ad63; margin-top: 4px; }
  .meta { text-align: right; font-size: 12px; line-height: 1.7; }
  .meta strong { font-size: 15px; color: #d6ad63; }
  .body { padding: 28px; }
  .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 26px; }
  .party h4 { font-size: 11px; text-transform: uppercase; letter-spacing: 1.4px; color: #6c726d; margin: 0 0 8px; }
  .party p { margin: 0; font-size: 13px; line-height: 1.65; }
  .party .name { font-weight: 700; font-size: 15px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th { background: #222725; color: #f3f0e8; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; }
  td { padding: 10px; border-bottom: 1px solid #e6e2d6; }
  td.num, th.num { text-align: right; }
  .totals { margin-top: 20px; margin-left: auto; width: 340px; font-size: 13px; }
  .totals div { display: flex; justify-content: space-between; padding: 7px 0; border-bottom: 1px dashed #e0dccf; }
  .totals .grand { border-bottom: none; background: #18a875; color: #171a19; font-weight: 800; font-size: 15px; padding: 12px; margin-top: 8px; border-radius: 6px; }
  .foot { padding: 22px 28px; border-top: 1px solid #e6e2d6; font-size: 11.5px; color: #6c726d; display: flex; justify-content: space-between; gap: 24px; }
  .stamp { display: inline-block; border: 1px solid #18a875; color: #128a5f; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
  @media print { body { padding: 0; } .sheet { border: none; } }
</style></head>
<body>
<div class="sheet">
  <div class="head">
    <div>
      <div class="brand">BULK<span>BRIDGE</span></div>
      <div class="tag">Tax Invoice · B2B Wholesale</div>
    </div>
    <div class="meta">
      <div><strong>${esc(order.orderNumber)}</strong></div>
      <div>Invoice date: ${formatDate(order.createdAt)}</div>
      <div>Order status: ${esc(order.status)}</div>
      <div>Payment: ${esc(order.paymentStatus)} ${order.paymentRef ? `(${esc(order.paymentRef)})` : ""}</div>
    </div>
  </div>
  <div class="body">
    <div class="parties">
      <div class="party">
        <h4>Supplier (seller)</h4>
        <p class="name">${esc(s?.businessName ?? s?.name ?? "—")}</p>
        <p>${esc(s?.address ?? "")}${s?.address ? ", " : ""}${esc(s?.city ?? "")} ${esc(s?.postalCode ?? "")}</p>
        <p>${esc(s?.state ?? "")}, ${esc(s?.country ?? "India")}</p>
        <p>GSTIN: ${esc(s?.gstin ?? "Not provided")}</p>
        <p>${esc(s?.phone ?? "")} · ${esc(s?.email ?? "")}</p>
      </div>
      <div class="party">
        <h4>Bill to (buyer)</h4>
        <p class="name">${esc(b?.businessName ?? b?.name ?? "—")}</p>
        <p>${esc(order.shipLine1 ?? "")}</p>
        <p>${esc(order.shipCity ?? "")} ${esc(order.shipPostalCode ?? "")}, ${esc(order.shipState ?? "")}</p>
        <p>GSTIN: ${esc(b?.gstin ?? "Not provided")}</p>
        <p>${esc(order.shipPhone ?? "")} · ${esc(b?.email ?? "")}</p>
      </div>
    </div>

    <table>
      <thead><tr>
        <th>#</th><th>Product / SKU</th><th>HSN</th>
        <th class="num">Qty</th><th class="num">Rate</th><th class="num">Taxable</th>
        <th class="num">GST %</th><th class="num">GST</th><th class="num">Total</th>
      </tr></thead>
      <tbody>
        ${items
          .map((it, idx) => {
            const rate = num(it.unitPrice);
            const qty = it.quantity;
            const taxable = round2(rate * qty);
            const gstRate = num(it.gstRate);
            const lineGst = round2((taxable * gstRate) / 100);
            return `<tr>
              <td>${idx + 1}</td>
              <td>${esc(it.productName)}<br/><small style="color:#6c726d">${esc(it.sku ?? "")}</small></td>
              <td>9999</td>
              <td class="num">${qty}</td>
              <td class="num">${rate.toFixed(2)}</td>
              <td class="num">${taxable.toFixed(2)}</td>
              <td class="num">${gstRate.toFixed(1)}%</td>
              <td class="num">${lineGst.toFixed(2)}</td>
              <td class="num">${round2(taxable + lineGst).toFixed(2)}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>

    <div class="totals">
      <div><span>Taxable value</span><span>INR ${subtotal.toFixed(2)}</span></div>
      ${
        taxSplit.mode === "IGST"
          ? `<div><span>IGST (Interstate)</span><span>INR ${taxSplit.igst.toFixed(2)}</span></div>`
          : `<div><span>CGST</span><span>INR ${taxSplit.cgst.toFixed(2)}</span></div>
      <div><span>SGST</span><span>INR ${taxSplit.sgst.toFixed(2)}</span></div>`
      }
      <div><span>Freight &amp; handling</span><span>INR ${shipping.toFixed(2)}</span></div>
      ${discount ? `<div><span>Discount</span><span>- INR ${discount.toFixed(2)}</span></div>` : ""}
      <div class="grand"><span>Grand total</span><span>INR ${total.toFixed(2)}</span></div>
    </div>
    <p style="font-size:12px;margin-top:14px;color:#6c726d">Amount in words: ${esc(amountInWords)}</p>
    <p style="font-size:12px;margin-top:6px;color:#6c726d">
      ${order.trackingNumber ? `Shipment: ${esc(order.carrier ?? "")} · Tracking ${esc(order.trackingNumber)}` : "Shipment details will be added once the supplier dispatches this order."}
    </p>
  </div>
  <div class="foot">
    <div>
      This is a system generated invoice produced by the BULKBRIDGE marketplace.<br/>
      Payment processed in ${esc(order.paymentMode ?? "simulated")} mode via ${esc(order.paymentMethod ?? "—")}.
    </div>
    <div style="text-align:right">
      <div class="stamp">${order.paymentStatus === "paid" ? "PAID" : "PAYMENT DUE"}</div>
      <p style="margin-top:10px">Authorised signatory<br/><strong>${esc(s?.businessName ?? "BULKBRIDGE")}</strong></p>
    </div>
  </div>
</div>
</body></html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      ...(download
        ? {
            "Content-Disposition": `attachment; filename="${safeDownloadFilename(`invoice-${order.orderNumber}.html`, "invoice.html")}"`,
          }
        : {}),
    },
  });
});
