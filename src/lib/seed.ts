import { db } from "@/db";
import {
  users,
  categories,
  products,
  priceTiers,
  orders,
  orderItems,
  quotations,
  reviews,
  addresses,
  notifications,
  tickets,
  wishlists,
  shipments,
  payments,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { round2, slugify } from "@/lib/utils";
import { count, eq } from "drizzle-orm";

const IMG = {
  warehouse: "https://images.pexels.com/photos/10834810/pexels-photo-10834810.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  crew: "https://images.pexels.com/photos/1797428/pexels-photo-1797428.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  pallets: "https://images.pexels.com/photos/4487363/pexels-photo-4487363.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  workers: "https://images.pexels.com/photos/4483862/pexels-photo-4483862.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  devices: "https://images.pexels.com/photos/14541064/pexels-photo-14541064.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  snacks: "https://images.pexels.com/photos/35084787/pexels-photo-35084787.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  apparel: "https://images.pexels.com/photos/7621382/pexels-photo-7621382.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  tea: "https://images.pexels.com/photos/35285855/pexels-photo-35285855.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  audio: "https://images.pexels.com/photos/14541063/pexels-photo-14541063.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  carton: "https://images.pexels.com/photos/9898358/pexels-photo-9898358.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  camera: "https://images.pexels.com/photos/6407567/pexels-photo-6407567.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  cart: "https://images.pexels.com/photos/26956442/pexels-photo-26956442.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  shelves: "https://images.pexels.com/photos/11835350/pexels-photo-11835350.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
};

export const DEMO_ACCOUNTS = [
  { role: "Administrator", email: "admin@bulkbridge.io", password: "Admin@123" },
  { role: "Manufacturer", email: "sales@nextron.in", password: "Mfg@12345" },
  { role: "Manufacturer", email: "hello@suryafoods.in", password: "Mfg@12345" },
  { role: "Manufacturer", email: "contact@vardhmanmil.com", password: "Mfg@12345" },
  { role: "Wholesaler", email: "buyer@primedist.in", password: "Whl@12345" },
  { role: "Retailer", email: "owner@kiranaking.in", password: "Ret@12345" },
];

const CATEGORY_SEED = [
  { name: "Electronics & Appliances", icon: "Cpu", description: "Devices, audio, mobile accessories and white goods at factory rates." },
  { name: "FMCG & Groceries", icon: "Wheat", description: "Staples, snacks, beverages and packaged foods in bulk cartons." },
  { name: "Textiles & Apparel", icon: "Shirt", description: "Fabrics, garments, uniforms and fashion essentials." },
  { name: "Packaging & Printing", icon: "Package", description: "Corrugated boxes, pouches, labels and print consumables." },
  { name: "Industrial Tools", icon: "Wrench", description: "Hand tools, power tools, fasteners and safety equipment." },
  { name: "Beauty & Personal Care", icon: "Sparkles", description: "Cosmetics, hygiene products and salon supplies." },
  { name: "Home & Kitchen", icon: "Home", description: "Cookware, storage, appliances and household essentials." },
  { name: "Office Supplies", icon: "Briefcase", description: "Stationery, furniture and business consumables." },
];

type ProductSeed = {
  seller: number;
  cat: string;
  name: string;
  sku: string;
  unit: string;
  moq: number;
  price: number;
  gst: number;
  stock: number;
  img: string;
  desc: string;
  tiers: Array<[number, number]>;
};

export async function seedDatabase(options: { force?: boolean } = {}) {
  const existing = await db.select({ n: count() }).from(users);
  if ((existing[0]?.n ?? 0) > 0 && !options.force) {
    return { seeded: false, message: "Database already contains data — seed skipped." };
  }

  if (options.force) {
    await db.delete(payments);
    await db.delete(shipments);
    await db.delete(orderItems);
    await db.delete(orders);
    await db.delete(reviews);
    await db.delete(wishlists);
    await db.delete(quotations);
    await db.delete(notifications);
    await db.delete(tickets);
    await db.delete(addresses);
    await db.delete(priceTiers);
    await db.delete(products);
    await db.delete(categories);
    await db.delete(users);
  }

  const hash = await hashPassword("Admin@123");
  const mfgHash = await hashPassword("Mfg@12345");
  const whlHash = await hashPassword("Whl@12345");
  const retHash = await hashPassword("Ret@12345");

  const admin = await db
    .insert(users)
    .values({
      name: "Aditi Raghavan",
      email: "admin@bulkbridge.io",
      passwordHash: hash,
      role: "admin",
      businessName: "BULKBRIDGE Platform",
      phone: "+91 98000 10000",
      city: "Bengaluru",
      state: "Karnataka",
      verificationStatus: "verified",
      bio: "Platform operations and trust & safety.",
    })
    .returning();

  const mfg1 = await db
    .insert(users)
    .values({
      name: "Rohan Mehta",
      email: "sales@nextron.in",
      passwordHash: mfgHash,
      role: "manufacturer",
      businessName: "Nextron Electronics Pvt Ltd",
      gstin: "27AABCN1234K1Z5",
      phone: "+91 98200 44112",
      website: "https://nextron.example",
      address: "Plot 42, MIDC Industrial Area",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411019",
      verificationStatus: "verified",
      bio: "ISO 9001 manufacturer of consumer electronics and audio accessories since 2004.",
    })
    .returning();

  const mfg2 = await db
    .insert(users)
    .values({
      name: "Lakshmi Narayan",
      email: "hello@suryafoods.in",
      passwordHash: mfgHash,
      role: "manufacturer",
      businessName: "Surya Foods & Beverages",
      gstin: "29AAECS8821M1ZQ",
      phone: "+91 99450 22011",
      website: "https://suryafoods.example",
      address: "Survey 88, Peenya 2nd Stage",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560058",
      verificationStatus: "verified",
      bio: "FSSAI certified producer of snacks, spices and ready-to-cook staples.",
    })
    .returning();

  const mfg3 = await db
    .insert(users)
    .values({
      name: "Harpreet Singh",
      email: "contact@vardhmanmil.com",
      passwordHash: mfgHash,
      role: "manufacturer",
      businessName: "Vardhman Textile Mills",
      gstin: "03AACCV4410P1Z2",
      phone: "+91 98140 77233",
      address: "Focal Point, Phase V",
      city: "Ludhiana",
      state: "Punjab",
      postalCode: "141010",
      verificationStatus: "verified",
      bio: "Knitting, dyeing and garmenting unit supplying retail chains across North India.",
    })
    .returning();

  const mfg4 = await db
    .insert(users)
    .values({
      name: "Imran Sheikh",
      email: "info@ironcrafttools.in",
      passwordHash: mfgHash,
      role: "manufacturer",
      businessName: "IronCraft Tools",
      gstin: "24AADCI9921R1ZX",
      phone: "+91 97230 55100",
      city: "Ahmedabad",
      state: "Gujarat",
      postalCode: "382430",
      verificationStatus: "pending",
      bio: "Drop-forged hand tools and industrial fasteners.",
    })
    .returning();

  const whl1 = await db
    .insert(users)
    .values({
      name: "Faizan Qureshi",
      email: "buyer@primedist.in",
      passwordHash: whlHash,
      role: "wholesaler",
      businessName: "Prime Distribution Co",
      gstin: "07AAFCP3311L1ZK",
      phone: "+91 98111 90021",
      city: "New Delhi",
      state: "Delhi",
      postalCode: "110033",
      verificationStatus: "verified",
      bio: "Pan-India distributor covering 4,200+ retail outlets.",
    })
    .returning();

  const whl2 = await db
    .insert(users)
    .values({
      name: "Meera Krishnan",
      email: "purchase@metrotradelinks.in",
      passwordHash: whlHash,
      role: "wholesaler",
      businessName: "Metro Trade Links",
      gstin: "32AACPM9921T1ZB",
      phone: "+91 98470 12233",
      city: "Kochi",
      state: "Kerala",
      postalCode: "682035",
      verificationStatus: "pending",
      bio: "Import and wholesale trading for South India modern trade.",
    })
    .returning();

  const ret1 = await db
    .insert(users)
    .values({
      name: "Sunita Desai",
      email: "owner@kiranaking.in",
      passwordHash: retHash,
      role: "retailer",
      businessName: "Kirana King Retail",
      gstin: "27AAJCD1122F1Z8",
      phone: "+91 99220 84455",
      city: "Nashik",
      state: "Maharashtra",
      postalCode: "422002",
      verificationStatus: "verified",
      bio: "12-store neighbourhood grocery chain.",
    })
    .returning();

  const ret2 = await db
    .insert(users)
    .values({
      name: "Vikram Rao",
      email: "buy@urbanmartstore.in",
      passwordHash: retHash,
      role: "retailer",
      businessName: "UrbanMart Store",
      phone: "+91 90000 77123",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500034",
      verificationStatus: "verified",
      bio: "Online-first reseller of electronics and lifestyle products.",
    })
    .returning();

  const ids = {
    admin: admin[0].id,
    mfg1: mfg1[0].id,
    mfg2: mfg2[0].id,
    mfg3: mfg3[0].id,
    mfg4: mfg4[0].id,
    whl1: whl1[0].id,
    whl2: whl2[0].id,
    ret1: ret1[0].id,
    ret2: ret2[0].id,
  };

  const catRows = await db
    .insert(categories)
    .values(CATEGORY_SEED.map((c) => ({ ...c, slug: slugify(c.name) })))
    .returning();
  const catId = (name: string) => catRows.find((c) => c.name === name)?.id ?? null;

  const PRODUCT_SEED: ProductSeed[] = [
    { seller: ids.mfg1, cat: "Electronics & Appliances", name: "Nextron 10W TWS Earbuds Pro", sku: "NX-AUD-101", unit: "pcs", moq: 50, price: 649, gst: 18, stock: 4200, img: IMG.audio, desc: "True wireless earbuds with ENC mics, 32-hour case battery and IPX5 rating. Retail-ready colour box with 12-month warranty card.", tiers: [[100, 619], [500, 589], [2000, 549]] },
    { seller: ids.mfg1, cat: "Electronics & Appliances", name: "Nextron 65W GaN Fast Charger", sku: "NX-CHG-065", unit: "pcs", moq: 100, price: 899, gst: 18, stock: 2600, img: IMG.devices, desc: "BIS certified 65W GaN wall charger with dual USB-C PD 3.0 and PPS. Compact travel design for laptops and phones.", tiers: [[250, 859], [1000, 799]] },
    { seller: ids.mfg1, cat: "Electronics & Appliances", name: "Smart LED Panel Light 22W", sku: "NX-LGT-022", unit: "pcs", moq: 40, price: 545, gst: 12, stock: 1800, img: IMG.workers, desc: "Slim round LED panel with driver, 3-year replacement warranty, 6500K cool daylight.", tiers: [[200, 512], [800, 480]] },
    { seller: ids.mfg1, cat: "Office Supplies", name: "Ergonomic Mesh Office Chair", sku: "NX-OFC-301", unit: "pcs", moq: 10, price: 4250, gst: 18, stock: 320, img: IMG.cart, desc: "Height-adjustable mesh back chair with lumbar support and gas-lift, KD packed.", tiers: [[50, 3980], [150, 3750]] },
    { seller: ids.mfg2, cat: "FMCG & Groceries", name: "Surya Masala Chai 500g (24 pack)", sku: "SY-TEA-500", unit: "carton", moq: 20, price: 3120, gst: 5, stock: 900, img: IMG.tea, desc: "CTC blended masala chai, 500g foil pouches, 24 per carton. Shelf life 18 months.", tiers: [[50, 2980], [200, 2810]] },
    { seller: ids.mfg2, cat: "FMCG & Groceries", name: "Crispy Potato Chips 40g (60 pack)", sku: "SY-SNK-040", unit: "carton", moq: 25, price: 1140, gst: 12, stock: 1500, img: IMG.snacks, desc: "Four flavours, nitrogen-flushed 40g packs. MRP ₹20 per pack, healthy retailer margin.", tiers: [[100, 1080], [400, 1020]] },
    { seller: ids.mfg2, cat: "FMCG & Groceries", name: "Cold Pressed Groundnut Oil 5L", sku: "SY-OIL-005", unit: "can", moq: 30, price: 1180, gst: 5, stock: 640, img: IMG.carton, desc: "Wood-pressed groundnut oil, FSSAI licensed, 5L PET can with tamper-proof seal.", tiers: [[120, 1120], [400, 1055]] },
    { seller: ids.mfg2, cat: "FMCG & Groceries", name: "Instant Poha Mix 200g (30 pack)", sku: "SY-RTC-200", unit: "carton", moq: 15, price: 1290, gst: 5, stock: 780, img: IMG.snacks, desc: "Ready-to-cook poha with vegetable flakes and seasoning sachet.", tiers: [[60, 1225], [250, 1160]] },
    { seller: ids.mfg3, cat: "Textiles & Apparel", name: "Combed Cotton T-Shirt (Assorted)", sku: "VT-APP-100", unit: "pcs", moq: 200, price: 168, gst: 5, stock: 12000, img: IMG.apparel, desc: "180 GSM bio-washed combed cotton tee, 6 colours, S-XXL assorted ratio packing.", tiers: [[1000, 154], [5000, 139]] },
    { seller: ids.mfg3, cat: "Textiles & Apparel", name: "Poly-Cotton Shirting Fabric", sku: "VT-FAB-220", unit: "metre", moq: 300, price: 78, gst: 12, stock: 22000, img: IMG.pallets, desc: "60x40 poly-cotton shirting, 58 inch width, reactive dyed, colour-fast.", tiers: [[2000, 72], [8000, 66]] },
    { seller: ids.mfg3, cat: "Textiles & Apparel", name: "Corporate Uniform Set", sku: "VT-UNI-310", unit: "set", moq: 50, price: 720, gst: 12, stock: 3400, img: IMG.workers, desc: "Shirt plus trouser uniform set with custom embroidery option, size-set packing.", tiers: [[200, 675], [800, 620]] },
    { seller: ids.mfg3, cat: "Packaging & Printing", name: "Corrugated Shipper Box 5-Ply", sku: "VT-PKG-500", unit: "pcs", moq: 500, price: 26, gst: 18, stock: 45000, img: IMG.carton, desc: "12x9x6 inch 5-ply corrugated box, 7 kg burst strength, plain or printed.", tiers: [[2500, 24], [10000, 21.5]] },
    { seller: ids.mfg1, cat: "Electronics & Appliances", name: "Action Camera 4K Kit", sku: "NX-CAM-400", unit: "pcs", moq: 25, price: 5499, gst: 18, stock: 410, img: IMG.camera, desc: "4K/30fps action camera with waterproof housing, mounts and dual batteries.", tiers: [[100, 5199], [300, 4899]] },
    { seller: ids.mfg1, cat: "Home & Kitchen", name: "Stainless Storage Container Set", sku: "NX-HOM-210", unit: "set", moq: 60, price: 890, gst: 18, stock: 1450, img: IMG.shelves, desc: "7-piece airtight SS container set with gift packaging for retail display.", tiers: [[300, 838], [1000, 780]] },
    { seller: ids.mfg2, cat: "Beauty & Personal Care", name: "Herbal Handwash 5L Can", sku: "SY-PC-500", unit: "can", moq: 24, price: 640, gst: 18, stock: 980, img: IMG.crew, desc: "Aloe and neem based handwash concentrate, refill can for dispensers.", tiers: [[120, 604], [500, 566]] },
    { seller: ids.mfg4, cat: "Industrial Tools", name: "Chrome Vanadium Spanner Set", sku: "IC-TLS-012", unit: "set", moq: 40, price: 1450, gst: 18, stock: 600, img: IMG.warehouse, desc: "12-piece combination spanner set, mirror polished Cr-V steel with roll pouch.", tiers: [[200, 1360], [600, 1275]] },
  ];

  const productRows: Array<typeof products.$inferSelect> = [];
  for (const p of PRODUCT_SEED) {
    const rows = await db
      .insert(products)
      .values({
        sellerId: p.seller,
        categoryId: catId(p.cat),
        name: p.name,
        slug: `${slugify(p.name)}-${p.sku.toLowerCase()}`,
        sku: p.sku,
        description: p.desc,
        imageUrl: p.img,
        gallery: JSON.stringify([p.img]),
        unit: p.unit,
        moq: p.moq,
        price: p.price.toFixed(2),
        mrp: (p.price * 1.35).toFixed(2),
        gstRate: p.gst.toFixed(2),
        stock: p.stock,
        lowStockThreshold: Math.max(20, Math.round(p.stock * 0.05)),
        status: p.seller === ids.mfg4 ? "pending" : "approved",
        ratingAvg: "0",
        unitsSold: 0,
      })
      .returning();
    const prod = rows[0];
    productRows.push(prod);
    for (const [minQty, price] of p.tiers) {
      await db.insert(priceTiers).values({ productId: prod.id, minQty, price: price.toFixed(2) });
    }
  }

  const bySku = (sku: string) => productRows.find((p) => p.sku === sku)!;

  /* -------------------------------- orders -------------------------------- */
  async function createOrder(input: {
    buyer: number;
    seller: number;
    items: Array<{ sku: string; qty: number }>;
    status: (typeof orders.$inferSelect)["status"];
    paymentStatus: (typeof orders.$inferSelect)["paymentStatus"];
    method: string;
    address: { name: string; phone: string; line1: string; city: string; state: string; postalCode: string };
    daysAgo: number;
    tracking?: string;
  }) {
    const lines = input.items.map((it) => {
      const p = bySku(it.sku);
      const unit = round2(Number(p.price));
      const taxable = round2(unit * it.qty);
      const gst = round2((taxable * Number(p.gstRate)) / 100);
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        imageUrl: p.imageUrl,
        unitPrice: unit.toFixed(2),
        quantity: it.qty,
        gstRate: p.gstRate,
        lineTotal: round2(taxable + gst).toFixed(2),
        taxable,
        gst,
      };
    });
    const subtotal = round2(lines.reduce((s, l) => s + l.taxable, 0));
    const gstAmount = round2(lines.reduce((s, l) => s + l.gst, 0));
    const shipping = subtotal >= 250000 ? 0 : 650;
    const total = round2(subtotal + gstAmount + shipping);
    const created = new Date(Date.now() - input.daysAgo * 86400000);
    const orderRows = await db
      .insert(orders)
      .values({
        orderNumber: `BB-${created.getFullYear()}-${String(1000 + input.daysAgo * 7 + input.buyer).slice(-5)}`,
        buyerId: input.buyer,
        sellerId: input.seller,
        subtotal: subtotal.toFixed(2),
        gstAmount: gstAmount.toFixed(2),
        discount: "0",
        shippingCost: shipping.toFixed(2),
        total: total.toFixed(2),
        status: input.status,
        paymentStatus: input.paymentStatus,
        paymentMethod: input.method,
        paymentMode: "simulated",
        paymentRef: input.paymentStatus === "paid" ? `SIM-${Math.random().toString(36).slice(2, 10).toUpperCase()}` : null,
        shipName: input.address.name,
        shipPhone: input.address.phone,
        shipLine1: input.address.line1,
        shipCity: input.address.city,
        shipState: input.address.state,
        shipPostalCode: input.address.postalCode,
        shipCountry: "India",
        trackingNumber: input.tracking ?? null,
        carrier: input.tracking ? "BlueDart Surface" : null,
        timeline: JSON.stringify([
          { status: "pending", label: "Order placed", at: created.toISOString(), by: "System" },
          ...(input.status !== "pending"
            ? [{ status: input.status, label: `Order ${input.status}`, at: new Date(created.getTime() + 3600000).toISOString(), by: "Seller" }]
            : []),
        ]),
        createdAt: created,
      })
      .returning();
    const order = orderRows[0];
    await db.insert(orderItems).values(
      lines.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        productName: l.productName,
        sku: l.sku,
        imageUrl: l.imageUrl,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        gstRate: l.gstRate,
        lineTotal: l.lineTotal,
      }))
    );
    if (input.paymentStatus === "paid") {
      await db.insert(payments).values({
        orderId: order.id,
        userId: input.buyer,
        method: input.method,
        mode: "simulated",
        amount: total.toFixed(2),
        status: "success",
        reference: order.paymentRef ?? "SIM",
      });
    }
    if (input.tracking) {
      await db.insert(shipments).values({
        orderId: order.id,
        carrier: "BlueDart Surface",
        trackingNumber: input.tracking,
        status: input.status === "delivered" ? "delivered" : "in_transit",
        weightKg: "48.50",
        eta: new Date(Date.now() + 3 * 86400000),
        events: JSON.stringify([
          { at: created.toISOString(), label: "Picked up from origin hub" },
          { at: new Date(created.getTime() + 86400000).toISOString(), label: "In transit to destination" },
        ]),
      });
    }
    return order;
  }

  const addr1 = { name: "Sunita Desai", phone: "+91 99220 84455", line1: "Shop 4, Sharanpur Road", city: "Nashik", state: "Maharashtra", postalCode: "422002" };
  const addr2 = { name: "Vikram Rao", phone: "+91 90000 77123", line1: "12-2-831, Banjara Hills", city: "Hyderabad", state: "Telangana", postalCode: "500034" };
  const addr3 = { name: "Faizan Qureshi", phone: "+91 98111 90021", line1: "Godown 9, Azadpur Mandi", city: "New Delhi", state: "Delhi", postalCode: "110033" };

  await createOrder({ buyer: ids.ret1, seller: ids.mfg2, items: [{ sku: "SY-TEA-500", qty: 40 }, { sku: "SY-SNK-040", qty: 60 }], status: "delivered", paymentStatus: "paid", method: "upi", address: addr1, daysAgo: 21, tracking: "BD7781234IN" });
  await createOrder({ buyer: ids.ret1, seller: ids.mfg1, items: [{ sku: "NX-AUD-101", qty: 120 }], status: "shipped", paymentStatus: "paid", method: "card", address: addr1, daysAgo: 6, tracking: "BD7781902IN" });
  await createOrder({ buyer: ids.whl1, seller: ids.mfg3, items: [{ sku: "VT-APP-100", qty: 1200 }, { sku: "VT-FAB-220", qty: 800 }], status: "accepted", paymentStatus: "unpaid", method: "netbanking", address: addr3, daysAgo: 3 });
  await createOrder({ buyer: ids.ret2, seller: ids.mfg1, items: [{ sku: "NX-CHG-065", qty: 150 }], status: "pending", paymentStatus: "unpaid", method: "upi", address: addr2, daysAgo: 1 });
  await createOrder({ buyer: ids.whl1, seller: ids.mfg2, items: [{ sku: "SY-OIL-005", qty: 90 }], status: "processing", paymentStatus: "paid", method: "netbanking", address: addr3, daysAgo: 9 });

  /* ------------------------------ quotations ------------------------------ */
  const q1 = await db
    .insert(quotations)
    .values({
      quoteNumber: "QT-2026-0001",
      buyerId: ids.whl1,
      sellerId: ids.mfg1,
      productId: bySku("NX-AUD-101").id,
      productName: bySku("NX-AUD-101").name,
      quantity: 5000,
      targetPrice: "520.00",
      quotedPrice: "545.00",
      message: "Planning a festive season buy of 5,000 units. Need landed price with 30-day credit.",
      status: "countered",
      thread: JSON.stringify([
        { from: "Prime Distribution Co", role: "wholesaler", text: "Target ₹520 for 5,000 units with 30-day credit.", at: new Date(Date.now() - 4 * 86400000).toISOString() },
        { from: "Nextron Electronics", role: "manufacturer", text: "We can do ₹545 with 15-day credit and free freight above 3,000 units.", at: new Date(Date.now() - 3 * 86400000).toISOString(), quote: 545 },
        { from: "Prime Distribution Co", role: "wholesaler", text: "Meet us at ₹532 and we will release the PO this week.", at: new Date(Date.now() - 2 * 86400000).toISOString(), quote: 532 },
      ]),
      createdAt: new Date(Date.now() - 5 * 86400000),
    })
    .returning();

  await db.insert(quotations).values({
    quoteNumber: "QT-2026-0002",
    buyerId: ids.ret1,
    sellerId: ids.mfg2,
    productId: bySku("SY-TEA-500").id,
    productName: bySku("SY-TEA-500").name,
    quantity: 150,
    targetPrice: "2850.00",
    quotedPrice: "2920.00",
    message: "Monthly replenishment for our 12 stores. Best price for 150 cartons please.",
    status: "quoted",
    thread: JSON.stringify([
      { from: "Kirana King Retail", role: "retailer", text: "Need 150 cartons monthly at ₹2,850.", at: new Date(Date.now() - 2 * 86400000).toISOString(), quote: 2850 },
      { from: "Surya Foods", role: "manufacturer", text: "We can hold ₹2,920 with 60-day price protection.", at: new Date(Date.now() - 1 * 86400000).toISOString(), quote: 2920 },
    ]),
    createdAt: new Date(Date.now() - 2 * 86400000),
  });

  await db.insert(quotations).values({
    quoteNumber: "QT-2026-0003",
    buyerId: ids.ret2,
    sellerId: ids.mfg3,
    productName: "Custom printed poly-cotton tote bags",
    quantity: 3000,
    targetPrice: "42.00",
    message: "Looking for branded tote bags with our logo, 2 colours print.",
    status: "requested",
    createdAt: new Date(Date.now() - 86400000),
  });

  /* -------------------------------- reviews -------------------------------- */
  const reviewSeed = [
    { product: "SY-TEA-500", user: ids.ret1, rating: 5, title: "Consistent quality", comment: "Third repeat order. Blending is consistent and the carton packing survives transit well." },
    { product: "NX-AUD-101", user: ids.ret2, rating: 4, title: "Great margin product", comment: "Sells fast in our store. Battery case is solid, would like a lighter colour option." },
    { product: "VT-APP-100", user: ids.whl1, rating: 5, title: "Accurate size sets", comment: "Assorted ratio matched the PO exactly. GSM verified at 180." },
    { product: "SY-SNK-040", user: ids.ret1, rating: 4, title: "Good shelf life", comment: "Nitrogen flush keeps chips crisp. Two packs arrived crushed out of 60." },
  ];
  for (const r of reviewSeed) {
    const p = bySku(r.product);
    await db.insert(reviews).values({
      productId: p.id,
      userId: r.user,
      sellerId: p.sellerId,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
    });
  }
  for (const p of productRows) {
    const rs = reviewSeed.filter((r) => bySku(r.product).id === p.id);
    if (rs.length) {
      await db
        .update(products)
        .set({ ratingAvg: (rs.reduce((s, r) => s + r.rating, 0) / rs.length).toFixed(2), ratingCount: rs.length })
        .where(eq(products.id, p.id));
    }
  }

  /* ------------------------------- addresses ------------------------------- */
  await db.insert(addresses).values([
    { userId: ids.ret1, label: "Store", name: addr1.name, phone: addr1.phone, line1: addr1.line1, city: addr1.city, state: addr1.state, postalCode: addr1.postalCode, isDefault: true },
    { userId: ids.ret1, label: "Warehouse", name: "Sunita Desai", phone: "+91 99220 84455", line1: "Gala 7, Satpur MIDC", city: "Nashik", state: "Maharashtra", postalCode: "422007" },
    { userId: ids.whl1, label: "Godown", name: addr3.name, phone: addr3.phone, line1: addr3.line1, city: addr3.city, state: addr3.state, postalCode: addr3.postalCode, isDefault: true },
    { userId: ids.ret2, label: "Office", name: addr2.name, phone: addr2.phone, line1: addr2.line1, city: addr2.city, state: addr2.state, postalCode: addr2.postalCode, isDefault: true },
  ]);

  /* ------------------------------- wishlist ------------------------------- */
  await db.insert(wishlists).values([
    { userId: ids.ret1, productId: bySku("NX-CHG-065").id },
    { userId: ids.ret1, productId: bySku("SY-OIL-005").id },
    { userId: ids.whl1, productId: bySku("VT-PKG-500").id },
  ]);

  /* -------------------------------- tickets -------------------------------- */
  await db.insert(tickets).values([
    {
      ticketNumber: "SUP-1001",
      userId: ids.ret1,
      subject: "Invoice copy for order BB-2026-01007",
      category: "billing",
      priority: "low",
      status: "open",
      message: "Requesting a GST compliant invoice copy with our GSTIN printed on it.",
      thread: JSON.stringify([{ from: "Sunita Desai", role: "retailer", text: "Requesting a GST compliant invoice copy.", at: new Date(Date.now() - 2 * 86400000).toISOString() }]),
    },
    {
      ticketNumber: "SUP-1002",
      userId: ids.whl1,
      subject: "Freight damage claim — 3 cartons",
      category: "shipping",
      priority: "high",
      status: "in_progress",
      message: "Three cartons arrived water damaged. Photos shared with the seller.",
      thread: JSON.stringify([
        { from: "Faizan Qureshi", role: "wholesaler", text: "Three cartons arrived water damaged.", at: new Date(Date.now() - 5 * 86400000).toISOString() },
        { from: "BULKBRIDGE Support", role: "admin", text: "Claim registered with the carrier, resolution within 48 hours.", at: new Date(Date.now() - 4 * 86400000).toISOString() },
      ]),
      assignedTo: ids.admin,
    },
  ]);

  /* ---------------------------- notifications ---------------------------- */
  await db.insert(notifications).values([
    { userId: ids.mfg1, type: "order", title: "New order received", message: "Kirana King Retail placed an order for 120 units of Nextron 10W TWS Earbuds Pro.", link: "/dashboard/orders" },
    { userId: ids.mfg1, type: "quote", title: "Quotation countered", message: "Prime Distribution Co countered QT-2026-0001 at ₹532.", link: "/dashboard/quotations" },
    { userId: ids.mfg1, type: "stock", title: "Low stock alert", message: "Action Camera 4K Kit is below its reorder threshold (410 units left).", link: "/dashboard/products" },
    { userId: ids.ret1, type: "order", title: "Order shipped", message: "Order BB-2026-01011 is out for delivery with tracking BD7781902IN.", link: "/orders" },
    { userId: ids.whl1, type: "system", title: "Business verified", message: "Your GSTIN has been verified. You can now buy without order limits.", link: "/account" },
    { userId: ids.mfg4, type: "system", title: "Verification pending", message: "Your documents are under review by the BULKBRIDGE trust team.", link: "/account" },
    { userId: ids.admin, type: "system", title: "Manufacturer awaiting verification", message: "IronCraft Tools submitted business documents for review.", link: "/admin?tab=users" },
  ]);

  return {
    seeded: true,
    message: `Seeded ${Object.keys(ids).length} users, ${catRows.length} categories and ${productRows.length} products.`,
    quoteRef: q1[0].quoteNumber,
  };
}
