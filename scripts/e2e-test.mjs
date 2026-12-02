/**
 * BULKBRIDGE end-to-end workflow verification.
 * Run against a live server:  node scripts/e2e-test.mjs
 * Optional: BASE_URL=http://localhost:3000 node scripts/e2e-test.mjs
 *
 * Covers the five mandated workflows plus auth, authorisation, validation,
 * GST maths, stock movement, invoicing and password-reset behaviour.
 */
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
let pass = 0, fail = 0;
const log = [];

function check(name, cond, extra = "") {
  if (cond) { pass++; log.push(`  PASS  ${name}${extra ? " — " + extra : ""}`); }
  else { fail++; log.push(`  FAIL  ${name}${extra ? " — " + extra : ""}`); }
}

class Jar {
  constructor() { this.cookies = new Map(); }
  absorb(res) {
    const raw = res.headers.getSetCookie?.() ?? [];
    for (const c of raw) {
      const [pair] = c.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }
  header() { return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; "); }
}

async function req(jar, method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(jar ? { Cookie: jar.header() } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (jar) jar.absorb(res);
  let json = null;
  try { json = await res.json(); } catch { json = null; }
  return { status: res.status, json };
}

const stamp = Date.now().toString().slice(-6);
const admin = new Jar(), mfg = new Jar(), retailer = new Jar(), wholesaler = new Jar();
let mfgUserId = 0, retailerId = 0, wholesalerId = 0, newProductId = 0, orderId = 0, orderNumber = "", quoteId = 0;

console.log("\n=== BULKBRIDGE END-TO-END WORKFLOW TEST ===\n");

/* ------------------------------ pre-flight ------------------------------ */
const h = await req(null, "GET", "/api/health");
check("API health endpoint", h.status === 200 && h.json?.ok === true);
const anon = await req(null, "GET", "/api/products?limit=1");
check("Public product listing", anon.status === 200 && anon.json?.data?.total > 0, `${anon.json?.data?.total} approved products`);
const blocked = await req(null, "GET", "/api/admin/stats");
check("Unauthenticated admin API rejected (401)", blocked.status === 401);

/* ------------------------------- WORKFLOW 1 ------------------------------ */
console.log("WORKFLOW 1 — manufacturer registers, admin verifies, product published");
{
  const email = `e2e.mfg.${stamp}@bulkbridge.test`;
  const reg = await req(mfg, "POST", "/api/auth/register", {
    name: "E2E Manufacturer", email, password: "Test@1234", role: "manufacturer",
    businessName: `E2E Precision Works ${stamp}`, gstin: "27AABCE1234F1Z5",
    phone: "+91 90000 00001", city: "Pune", state: "Maharashtra", postalCode: "411001",
  });
  check("Manufacturer registration (201)", reg.status === 201 && reg.json?.success === true, reg.json?.error ?? "");
  mfgUserId = reg.json?.data?.user?.id ?? 0;
  check("Session cookie issued", mfg.cookies.has("bb_session"));
  check("New manufacturer starts unverified", reg.json?.data?.user?.verificationStatus === "pending");

  const pre = await req(mfg, "POST", "/api/products", {
    name: "Blocked Product", categoryId: 1,
    description: "This should be rejected because the supplier is not verified yet, minimum twenty chars.",
    sku: `E2E-BLK-${stamp}`, unit: "pcs", moq: 10, price: 100, gstRate: 18, stock: 100,
  });
  check("Unverified manufacturer cannot publish (403)", pre.status === 403, pre.json?.error ?? "");

  const dup = await req(new Jar(), "POST", "/api/auth/register", {
    name: "Dup", email, password: "Test@1234", role: "manufacturer", businessName: "Dup Co",
    phone: "+91 90000 00002", city: "Pune", state: "MH",
  });
  check("Duplicate email rejected (409)", dup.status === 409);

  const weak = await req(new Jar(), "POST", "/api/auth/register", {
    name: "X", email: `weak.${stamp}@bulkbridge.test`, password: "abc", role: "manufacturer",
    businessName: "Weak", phone: "1", city: "P", state: "M", gstin: "bad",
  });
  check("Validation rejects weak password/GSTIN (422)", weak.status === 422, weak.json?.error ?? "");

  const adminLogin = await req(admin, "POST", "/api/auth/login", { email: "admin@bulkbridge.io", password: "Admin@123" });
  check("Admin login", adminLogin.status === 200 && adminLogin.json?.data?.user?.role === "admin");
  const wrongPw = await req(new Jar(), "POST", "/api/auth/login", { email: "admin@bulkbridge.io", password: "wrong" });
  check("Wrong password rejected (401)", wrongPw.status === 401);

  const queue = await req(admin, "GET", "/api/admin/users?verification=pending&role=manufacturer");
  check("Admin sees verification queue", queue.status === 200 && queue.json.data.items.some((u) => u.id === mfgUserId));

  const verify = await req(admin, "PATCH", `/api/admin/users/${mfgUserId}`, { action: "verify" });
  check("Admin verifies manufacturer", verify.status === 200 && verify.json?.data?.user?.verificationStatus === "verified");

  const create = await req(mfg, "POST", "/api/products", {
    name: "E2E Forged Bolt Assembly", categoryId: 5,
    description: "High tensile forged bolt assembly produced for the end-to-end verification run, supplied in industrial cartons.",
    sku: `E2E-BLT-${stamp}`, unit: "box", moq: 25, price: 480, mrp: 620, gstRate: 18, stock: 2000,
    lowStockThreshold: 100, tiers: [{ minQty: 100, price: 455 }, { minQty: 500, price: 430 }],
  });
  check("Verified manufacturer creates product (201)", create.status === 201 && create.json?.data?.product?.id > 0);
  newProductId = create.json?.data?.product?.id ?? 0;
  check("New product starts pending approval", create.json?.data?.product?.status === "pending");

  const hidden = await req(null, "GET", `/api/products/${newProductId}`);
  check("Pending product hidden from marketplace (404)", hidden.status === 404);

  const approve = await req(admin, "PATCH", `/api/products/${newProductId}`, { status: "approved", moderationNote: "Documents verified" });
  check("Admin approves product", approve.status === 200 && approve.json?.data?.product?.status === "approved");

  const live = await req(null, "GET", `/api/products/${newProductId}`);
  check("Approved product visible in marketplace", live.status === 200 && live.json?.data?.product?.name === "E2E Forged Bolt Assembly");
  check("Bulk price tiers persisted", live.json?.data?.tiers?.length === 2);

  const edit = await req(mfg, "PUT", "/api/products", { id: newProductId, price: 495, stock: 2100 });
  check("Manufacturer edits own product", edit.status === 200 && Number(edit.json?.data?.product?.price) === 495);
}

/* ------------------------------- WORKFLOW 2 ------------------------------ */
console.log("WORKFLOW 2 — retailer registers, searches, filters, carts, checks out");
let addressId = 0;
{
  const email = `e2e.retail.${stamp}@bulkbridge.test`;
  const reg = await req(retailer, "POST", "/api/auth/register", {
    name: "E2E Retailer", email, password: "Test@1234", role: "retailer",
    businessName: `E2E Retail Corner ${stamp}`, phone: "+91 90000 00003",
    city: "Nashik", state: "Maharashtra", postalCode: "422002", address: "Shop 9, MG Road",
  });
  check("Retailer registration (201)", reg.status === 201);
  retailerId = reg.json?.data?.user?.id ?? 0;
  check("Retailer auto-verified", reg.json?.data?.user?.verificationStatus === "verified");

  const search = await req(null, "GET", "/api/products?q=bolt");
  check("Keyword search finds the new product", search.json?.data?.items?.some((p) => p.id === newProductId), `${search.json?.data?.total} hits`);
  const filtered = await req(null, "GET", "/api/products?category=5&minPrice=100&maxPrice=2000&inStock=true&sort=price_asc");
  check("Category + price + stock filters", filtered.status === 200 && filtered.json.data.items.every((p) => Number(p.price) >= 100 && Number(p.price) <= 2000 && p.stock > 0));
  const moqFilter = await req(null, "GET", "/api/products?maxMoq=50&limit=48");
  check("MOQ filter honoured", moqFilter.json.data.items.every((p) => p.moq <= 50));

  const addr = await req(retailer, "POST", "/api/addresses", {
    label: "Store", name: "E2E Retailer", phone: "+91 90000 00003", line1: "Shop 9, MG Road",
    city: "Nashik", state: "Maharashtra", postalCode: "422002", isDefault: true,
  });
  check("Saved address created", addr.status === 201 && addr.json?.data?.address?.id > 0);
  addressId = addr.json?.data?.address?.id ?? 0;
  const badAddr = await req(retailer, "POST", "/api/addresses", { label: "X", name: "Y", phone: "1", line1: "ab", city: "c", state: "s", postalCode: "abc" });
  check("Address validation rejects bad postal code (422)", badAddr.status === 422);

  const lowQty = await req(retailer, "POST", "/api/cart", { productId: newProductId, quantity: 5 });
  check("Cart rejects quantity below MOQ (400)", lowQty.status === 400, lowQty.json?.error ?? "");
  const overQty = await req(retailer, "POST", "/api/cart", { productId: newProductId, quantity: 99999 });
  check("Cart rejects quantity above stock (400)", overQty.status === 400);

  const add = await req(retailer, "POST", "/api/cart", { productId: newProductId, quantity: 120 });
  check("Add to cart at tier quantity (201)", add.status === 201);
  const cart = add.json?.data;
  check("Tier pricing applied (₹455 at 120 units)", cart?.lines?.[0]?.unitPrice === 455, `got ${cart?.lines?.[0]?.unitPrice}`);
  check("GST computed on cart line", cart?.lines?.[0]?.gst > 0, `GST ${cart?.lines?.[0]?.gst} on taxable ${cart?.lines?.[0]?.taxable}`);
  check("Cart grouped by supplier", cart?.sellerGroups?.length === 1 && cart?.sellerGroups?.[0]?.sellerId === mfgUserId);

  const bump = await req(retailer, "PATCH", "/api/cart", { itemId: cart.lines[0].id, quantity: 200 });
  check("Cart quantity updated", bump.status === 200 && bump.json.data.lines[0].quantity === 200);

  const wl = await req(retailer, "POST", "/api/wishlist", { productId: newProductId });
  check("Wishlist add", wl.status === 201 || wl.json?.data?.alreadyInWishlist === true);

  const checkout = await req(retailer, "POST", "/api/orders", { addressId, paymentMethod: "upi", notes: "E2E test order" });
  check("Checkout creates order (201)", checkout.status === 201 && checkout.json?.data?.orders?.length === 1, checkout.json?.error ?? "");
  orderId = checkout.json?.data?.orders?.[0]?.id ?? 0;
  orderNumber = checkout.json?.data?.orders?.[0]?.orderNumber ?? "";
  const emptyCart = await req(retailer, "GET", "/api/cart");
  check("Cart emptied after checkout", emptyCart.json?.data?.count === 0);

  const order = await req(retailer, "GET", `/api/orders/${orderId}`);
  check("Order persisted with items", order.status === 200 && order.json.data.items.length === 1 && order.json.data.items[0].quantity === 200);
  const o = order.json.data.order;
  check("Order total = taxable + GST + freight", Math.abs(o.total - (o.subtotal + o.gstAmount + o.shippingCost)) < 0.02, `total ${o.total}`);

  const stockAfter = await req(null, "GET", `/api/products/${newProductId}`);
  check("Stock decremented on order (2100 → 1900)", stockAfter.json.data.product.stock === 1900, `stock ${stockAfter.json.data.product.stock}`);

  const pay = await req(retailer, "POST", "/api/payments", { orderId, method: "upi", mode: "simulated", upiId: "e2e@okbank" });
  check("Simulated UPI payment succeeds", pay.status === 200 && String(pay.json?.data?.payment?.reference ?? "").startsWith("SIM-"));
  const badPay = await req(retailer, "POST", "/api/payments", { orderId, method: "card", cardNumber: "12", cardName: "x", cardExpiry: "13/20", cardCvv: "1" });
  check("Duplicate payment blocked (409/422)", badPay.status === 409 || badPay.status === 422);

  const invoice = await fetch(`${BASE}/api/orders/${orderId}/invoice`, { headers: { Cookie: retailer.header() } });
  const invoiceHtml = await invoice.text();
  check("GST invoice generated (HTML)", invoice.status === 200 && invoiceHtml.includes("Tax Invoice") && invoiceHtml.includes(orderNumber), `${invoiceHtml.length} bytes`);
  const invoiceAnon = await fetch(`${BASE}/api/orders/${orderId}/invoice`);
  check("Invoice requires authentication (401)", invoiceAnon.status === 401);
}

/* ------------------------------- WORKFLOW 3 ------------------------------ */
console.log("WORKFLOW 3 — supplier accepts, ships, buyer tracks, delivered");
{
  const incoming = await req(mfg, "GET", "/api/orders?scope=sell");
  check("Manufacturer sees incoming order", incoming.json?.data?.items?.some((x) => x.id === orderId));

  const accept = await req(mfg, "PATCH", `/api/orders/${orderId}`, { status: "accepted" });
  check("Manufacturer accepts order", accept.status === 200 && accept.json.data.order.status === "accepted");

  const noTrack = await req(mfg, "PATCH", `/api/orders/${orderId}`, { status: "shipped" });
  check("Ship without tracking rejected (400)", noTrack.status === 400, noTrack.json?.error ?? "");

  const ship = await req(mfg, "PATCH", `/api/orders/${orderId}`, { status: "shipped", carrier: "Delhivery Cargo", trackingNumber: "DL9988776IN" });
  check("Manufacturer dispatches with tracking", ship.status === 200 && ship.json.data.order.trackingNumber === "DL9988776IN");

  const tracked = await req(retailer, "GET", `/api/orders/${orderId}`);
  check("Buyer sees shipment + tracking events", tracked.json?.data?.shipments?.length === 1 && tracked.json.data.shipments[0].events.length >= 2);
  check("Order timeline has 3+ events", tracked.json.data.order.timeline.length >= 3, `${tracked.json.data.order.timeline.length} events`);

  const notif = await req(retailer, "GET", "/api/notifications");
  check("Buyer received order notifications", notif.json?.data?.items?.length > 0 && notif.json.data.items.some((n) => n.type === "order"));

  const illegal = await req(retailer, "PATCH", `/api/orders/${orderId}`, { status: "delivered" });
  check("Buyer cannot mark delivered (403)", illegal.status === 403);

  const deliver = await req(mfg, "PATCH", `/api/orders/${orderId}`, { status: "delivered" });
  check("Manufacturer marks delivered", deliver.status === 200 && deliver.json.data.order.status === "delivered");

  const review = await req(retailer, "POST", "/api/reviews", { productId: newProductId, rating: 5, title: "Excellent bulk supply", comment: "Delivered on time and the tier pricing was honoured exactly as quoted." });
  check("Buyer reviews delivered product", review.status === 201 || review.status === 200);
  const rated = await req(null, "GET", `/api/products/${newProductId}`);
  check("Product rating recalculated", Number(rated.json.data.product.ratingAvg) === 5 && rated.json.data.product.ratingCount === 1);

  const reorder = await req(retailer, "POST", "/api/cart", { productId: newProductId, quantity: 25 });
  check("Reorder adds product back to cart", reorder.status === 201 && reorder.json.data.count === 1);
  await req(retailer, "DELETE", "/api/cart?all=true");

  const second = await req(retailer, "POST", "/api/orders", { items: [{ productId: newProductId, quantity: 50 }], addressId, paymentMethod: "credit" });
  const rejId = second.json?.data?.orders?.[0]?.id;
  check("Direct buy-now order created", second.status === 201 && rejId > 0);
  const noReason = await req(mfg, "PATCH", `/api/orders/${rejId}`, { status: "rejected" });
  check("Reject without reason blocked (400)", noReason.status === 400);
  const rejected = await req(mfg, "PATCH", `/api/orders/${rejId}`, { status: "rejected", reason: "Capacity full this month" });
  check("Manufacturer rejects with reason", rejected.status === 200);
  const restored = await req(null, "GET", `/api/products/${newProductId}`);
  check("Stock restored after rejection", restored.json.data.product.stock === 1900, `stock ${restored.json.data.product.stock}`);
}

/* ------------------------------- WORKFLOW 4 ------------------------------ */
console.log("WORKFLOW 4 — quotation request, negotiation, acceptance generates order");
{
  const wReg = await req(wholesaler, "POST", "/api/auth/register", {
    name: "E2E Wholesaler", email: `e2e.whole.${stamp}@bulkbridge.test`, password: "Test@1234",
    role: "wholesaler", businessName: `E2E Wholesale Hub ${stamp}`, gstin: "07AABCE9999K1Z1",
    phone: "+91 90000 00004", city: "Delhi", state: "Delhi", postalCode: "110001",
  });
  check("Wholesaler registration (201)", wReg.status === 201);
  wholesalerId = wReg.json?.data?.user?.id ?? 0;

  const wAddr = await req(wholesaler, "POST", "/api/addresses", {
    label: "Godown", name: "E2E Wholesaler", phone: "+91 90000 00004", line1: "Godown 4, Azadpur Mandi",
    city: "Delhi", state: "Delhi", postalCode: "110001", isDefault: true,
  });
  check("Wholesaler saved address for quotation orders", wAddr.status === 201);

  const rq = await req(wholesaler, "POST", "/api/quotations", {
    sellerId: mfgUserId, productId: newProductId, quantity: 800, targetPrice: 420,
    message: "Need 800 boxes delivered in two shipments with 30 day credit terms please.",
  });
  check("Wholesaler raises RFQ (201)", rq.status === 201 && rq.json.data.quotation.status === "requested");
  quoteId = rq.json?.data?.quotation?.id ?? 0;

  const badRq = await req(wholesaler, "POST", "/api/quotations", { sellerId: mfgUserId, productId: newProductId, quantity: 2, message: "We would like two boxes as samples before committing to the annual volume." });
  check("RFQ below supplier MOQ rejected (400)", badRq.status === 400, badRq.json?.error ?? "");

  const sellerSees = await req(mfg, "GET", "/api/quotations");
  check("Manufacturer receives RFQ", sellerSees.json?.data?.items?.some((q) => q.id === quoteId));

  const buyerCannotQuote = await req(wholesaler, "PATCH", `/api/quotations/${quoteId}`, { action: "quote", price: 430 });
  check("Buyer cannot submit a supplier quote (403)", buyerCannotQuote.status === 403);

  const quote = await req(mfg, "PATCH", `/api/quotations/${quoteId}`, { action: "quote", price: 445, message: "Best price for 800 boxes with 15 day credit." });
  check("Manufacturer quotes ₹445", quote.status === 200 && quote.json.data.quotation.quotedPrice === 445 && quote.json.data.quotation.status === "quoted");

  const counter = await req(wholesaler, "PATCH", `/api/quotations/${quoteId}`, { action: "counter", price: 428, message: "Meet us at 428 and we release the PO today." });
  check("Wholesaler counters at ₹428", counter.status === 200 && counter.json.data.quotation.status === "countered");
  check("Negotiation thread stores all messages", counter.json.data.quotation.thread.length === 3, `${counter.json.data.quotation.thread.length} messages`);

  const accept = await req(wholesaler, "PATCH", `/api/quotations/${quoteId}`, { action: "accept" });
  check("Accepting quotation generates an order", accept.status === 200 && accept.json?.data?.order?.id > 0, accept.json?.data?.order?.orderNumber ?? accept.json?.error ?? "");
  const qOrderId = accept.json?.data?.order?.id;

  if (qOrderId) {
    const generated = await req(wholesaler, "GET", `/api/orders/${qOrderId}`);
    check("Generated order priced at quoted rate", Number(generated.json.data.items[0].unitPrice) === 445, `unit ${generated.json.data.items[0].unitPrice}`);
    check("Generated order quantity matches RFQ", generated.json.data.items[0].quantity === 800);
    check("Generated order links back to quotation", generated.json.data.order.quotationId === quoteId);
  }

  const doubleAccept = await req(wholesaler, "PATCH", `/api/quotations/${quoteId}`, { action: "accept" });
  check("Quotation cannot be accepted twice (409)", doubleAccept.status === 409);
}

/* ------------------------------- WORKFLOW 5 ------------------------------ */
console.log("WORKFLOW 5 — admin manages users, products, orders, categories, analytics");
{
  const stats = await req(admin, "GET", "/api/admin/stats");
  check("Platform statistics load", stats.status === 200 && stats.json.data.counts.users > 0, `${stats.json.data.counts.users} users / GMV ${Math.round(stats.json.data.revenue.gross)}`);
  check("Revenue analytics include commission", stats.json.data.revenue.commission >= 0);
  check("Users grouped by role", stats.json.data.usersByRole.length >= 3);

  const suspend = await req(admin, "PATCH", `/api/admin/users/${retailerId}`, { action: "suspend", verificationNote: "E2E suspension test" });
  check("Admin suspends account", suspend.status === 200 && suspend.json.data.user.suspended === true);
  const suspendedSession = await req(retailer, "GET", "/api/auth/me");
  check("Suspended user loses session access (401)", suspendedSession.status === 401);
  const reinstate = await req(admin, "PATCH", `/api/admin/users/${retailerId}`, { action: "reinstate" });
  check("Admin reinstates account", reinstate.status === 200 && reinstate.json.data.user.suspended === false);

  const meAdmin = await req(admin, "GET", "/api/auth/me");
  const selfDelete = await req(admin, "PATCH", `/api/admin/users/${meAdmin.json.data.user.id}`, { action: "delete" });
  check("Admin cannot delete own account (400)", selfDelete.status === 400);

  const cat = await req(admin, "POST", "/api/categories", { name: `E2E Test Category ${stamp}`, description: "Temporary category for verification" });
  check("Admin creates category (201)", cat.status === 201);
  const catId = cat.json?.data?.category?.id;
  const dupCat = await req(admin, "POST", "/api/categories", { name: `E2E Test Category ${stamp}` });
  check("Duplicate category rejected (409)", dupCat.status === 409);
  const editCat = await req(admin, "PUT", "/api/categories", { id: catId, name: `E2E Updated ${stamp}`, description: "Updated" });
  check("Admin edits category", editCat.status === 200 && editCat.json.data.category.name.startsWith("E2E Updated"));
  const buyerCat = await req(retailer, "POST", "/api/categories", { name: "Hacked" });
  check("Non-admin cannot create category (403)", buyerCat.status === 403);
  const delCat = await req(admin, "DELETE", `/api/categories?id=${catId}`);
  check("Admin deletes category", delCat.status === 200);

  const adminOrders = await req(admin, "GET", "/api/orders?scope=admin&limit=50");
  check("Admin monitors all orders", adminOrders.json?.data?.items?.length >= 4, `${adminOrders.json.data.items.length} orders`);
  const retailerScope = await req(retailer, "GET", "/api/orders?scope=admin");
  check("Non-admin blocked from admin order scope (403)", retailerScope.status === 403);

  const ticket = await req(retailer, "POST", "/api/tickets", { subject: "E2E freight damage claim", category: "shipping", priority: "high", message: "Two cartons arrived crushed during the end to end verification run." });
  check("User raises support ticket (201)", ticket.status === 201 && ticket.json.data.ticket.ticketNumber.startsWith("SUP-"));
  const ticketId = ticket.json?.data?.ticket?.id;
  const adminReply = await req(admin, "PATCH", "/api/tickets", { id: ticketId, text: "Claim registered with the carrier, refund within 48 hours.", status: "resolved" });
  check("Admin replies and resolves ticket", adminReply.status === 200 && adminReply.json.data.ticket.status === "resolved");
  const userReply = await req(retailer, "PATCH", "/api/tickets", { id: ticketId, text: "Thank you, confirmed." });
  check("User can follow up on own ticket", userReply.status === 200 && userReply.json.data.ticket.thread.length === 3);

  const inquiry = await req(retailer, "POST", "/api/inquiries", { productId: newProductId, subject: "Sample availability", message: "Can you share two samples before we place a repeat order?" });
  check("Buyer sends supplier inquiry (201)", inquiry.status === 201);
  const answer = await req(mfg, "PATCH", "/api/inquiries", { id: inquiry.json.data.inquiry.id, reply: "Yes, two samples can be couriered against a refundable deposit." });
  check("Manufacturer answers inquiry", answer.status === 200 && answer.json.data.inquiry.status === "answered");

  const compare = await req(null, "GET", `/api/compare?ids=${newProductId},1,2`);
  check("Supplier comparison endpoint", compare.status === 200 && compare.json.data.items.length >= 2);
}

/* --------------------------- persistence & auth -------------------------- */
console.log("PERSISTENCE, AUTH & SESSION CHECKS");
{
  const fresh = await req(null, "GET", `/api/products/${newProductId}`);
  check("Public catalogue readable without a session", fresh.status === 200);
  const me = await req(retailer, "GET", "/api/auth/me");
  check("JWT session survives repeated requests", me.status === 200 && me.json.data.user.email.includes(stamp));

  const profile = await req(retailer, "POST", "/api/auth/profile", { phone: "+91 88888 77777", city: "Pune" });
  check("Profile update persists", profile.status === 200 && profile.json.data.user.city === "Pune");
  const wrongPwChange = await req(retailer, "POST", "/api/auth/profile", { currentPassword: "nope", newPassword: "Brand@New123" });
  check("Password change requires current password (401)", wrongPwChange.status === 401);

  const logout = await req(retailer, "POST", "/api/auth/logout");
  check("Logout clears session", logout.status === 200 && !retailer.cookies.get("bb_session"));
  const afterLogout = await req(retailer, "GET", "/api/auth/me");
  check("Protected route rejects after logout (401)", afterLogout.status === 401);

  const forgot = await req(null, "POST", "/api/auth/forgot-password", { email: `e2e.retail.${stamp}@bulkbridge.test` });
  check("Password reset token generated", forgot.status === 200 && Boolean(forgot.json?.data?.resetToken));
  const reset = await req(null, "POST", "/api/auth/reset-password", { token: forgot.json.data.resetToken, password: "Brand@New123" });
  check("Password reset applied", reset.status === 200);
  const relogin = await req(new Jar(), "POST", "/api/auth/login", { email: `e2e.retail.${stamp}@bulkbridge.test`, password: "Brand@New123" });
  check("Login works with the new password", relogin.status === 200);
  const stale = await req(null, "POST", "/api/auth/reset-password", { token: forgot.json.data.resetToken, password: "Another@123" });
  check("Used reset token cannot be replayed (400)", stale.status === 400);
}

/* ------------------------------- cleanup -------------------------------- */
for (const id of [retailerId, wholesalerId, mfgUserId]) {
  if (id) await req(admin, "PATCH", `/api/admin/users/${id}`, { action: "delete" }).catch(() => {});
}
const cleaned = await req(null, "GET", "/api/products?q=E2E%20Forged");
check("Test data cleaned up", cleaned.json?.data?.total === 0);

console.log("\n" + log.join("\n"));
console.log(`\n=== RESULT: ${pass} passed, ${fail} failed ===\n`);
process.exit(fail === 0 ? 0 : 1);
