export const CATALOG_IMAGES = {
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
} as const;

export const DEMO_ACCOUNTS = [
  { role: "Administrator", email: "admin@bulkbridge.io", password: "Admin@123" },
  { role: "Manufacturer", email: "sales@nextron.in", password: "Mfg@12345" },
  { role: "Manufacturer", email: "hello@suryafoods.in", password: "Mfg@12345" },
  { role: "Manufacturer", email: "contact@vardhmanmil.com", password: "Mfg@12345" },
  { role: "Wholesaler", email: "buyer@primedist.in", password: "Whl@12345" },
  { role: "Retailer", email: "owner@kiranaking.in", password: "Ret@12345" },
];

export const CATEGORY_SEED = [
  { name: "Electronics & Appliances", icon: "Cpu", description: "Devices, audio, mobile accessories and white goods at factory rates." },
  { name: "FMCG & Groceries", icon: "Wheat", description: "Staples, snacks, beverages and packaged foods in bulk cartons." },
  { name: "Textiles & Apparel", icon: "Shirt", description: "Fabrics, garments, uniforms and fashion essentials." },
  { name: "Packaging & Printing", icon: "Package", description: "Corrugated boxes, pouches, labels and print consumables." },
  { name: "Industrial Tools", icon: "Wrench", description: "Hand tools, power tools, fasteners and safety equipment." },
  { name: "Beauty & Personal Care", icon: "Sparkles", description: "Cosmetics, hygiene products and salon supplies." },
  { name: "Home & Kitchen", icon: "Home", description: "Cookware, storage, appliances and household essentials." },
  { name: "Office Supplies", icon: "Briefcase", description: "Stationery, furniture and business consumables." },
];

export type SeedSellerKey = "mfg1" | "mfg2" | "mfg3" | "mfg4";

export type ProductSeed = {
  sellerKey: SeedSellerKey;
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

const IMG = CATALOG_IMAGES;

export const PRODUCT_CATALOG: ProductSeed[] = [
  { sellerKey: "mfg1", cat: "Electronics & Appliances", name: "Nextron 10W TWS Earbuds Pro", sku: "NX-AUD-101", unit: "pcs", moq: 50, price: 649, gst: 18, stock: 4200, img: IMG.audio, desc: "True wireless earbuds with ENC mics, 32-hour case battery and IPX5 rating. Retail-ready colour box with 12-month warranty card.", tiers: [[100, 619], [500, 589], [2000, 549]] },
  { sellerKey: "mfg1", cat: "Electronics & Appliances", name: "Nextron 65W GaN Fast Charger", sku: "NX-CHG-065", unit: "pcs", moq: 100, price: 899, gst: 18, stock: 2600, img: IMG.devices, desc: "BIS certified 65W GaN wall charger with dual USB-C PD 3.0 and PPS. Compact travel design for laptops and phones.", tiers: [[250, 859], [1000, 799]] },
  { sellerKey: "mfg1", cat: "Electronics & Appliances", name: "Smart LED Panel Light 22W", sku: "NX-LGT-022", unit: "pcs", moq: 40, price: 545, gst: 12, stock: 1800, img: IMG.workers, desc: "Slim round LED panel with driver, 3-year replacement warranty, 6500K cool daylight.", tiers: [[200, 512], [800, 480]] },
  { sellerKey: "mfg1", cat: "Office Supplies", name: "Ergonomic Mesh Office Chair", sku: "NX-OFC-301", unit: "pcs", moq: 10, price: 4250, gst: 18, stock: 320, img: IMG.cart, desc: "Height-adjustable mesh back chair with lumbar support and gas-lift, KD packed.", tiers: [[50, 3980], [150, 3750]] },
  { sellerKey: "mfg2", cat: "FMCG & Groceries", name: "Surya Masala Chai 500g (24 pack)", sku: "SY-TEA-500", unit: "carton", moq: 20, price: 3120, gst: 5, stock: 900, img: IMG.tea, desc: "CTC blended masala chai, 500g foil pouches, 24 per carton. Shelf life 18 months.", tiers: [[50, 2980], [200, 2810]] },
  { sellerKey: "mfg2", cat: "FMCG & Groceries", name: "Crispy Potato Chips 40g (60 pack)", sku: "SY-SNK-040", unit: "carton", moq: 25, price: 1140, gst: 12, stock: 1500, img: IMG.snacks, desc: "Four flavours, nitrogen-flushed 40g packs. MRP ₹20 per pack, healthy retailer margin.", tiers: [[100, 1080], [400, 1020]] },
  { sellerKey: "mfg2", cat: "FMCG & Groceries", name: "Cold Pressed Groundnut Oil 5L", sku: "SY-OIL-005", unit: "can", moq: 30, price: 1180, gst: 5, stock: 640, img: IMG.carton, desc: "Wood-pressed groundnut oil, FSSAI licensed, 5L PET can with tamper-proof seal.", tiers: [[120, 1120], [400, 1055]] },
  { sellerKey: "mfg2", cat: "FMCG & Groceries", name: "Instant Poha Mix 200g (30 pack)", sku: "SY-RTC-200", unit: "carton", moq: 15, price: 1290, gst: 5, stock: 780, img: IMG.snacks, desc: "Ready-to-cook poha with vegetable flakes and seasoning sachet.", tiers: [[60, 1225], [250, 1160]] },
  { sellerKey: "mfg3", cat: "Textiles & Apparel", name: "Combed Cotton T-Shirt (Assorted)", sku: "VT-APP-100", unit: "pcs", moq: 200, price: 168, gst: 5, stock: 12000, img: IMG.apparel, desc: "180 GSM bio-washed combed cotton tee, 6 colours, S-XXL assorted ratio packing.", tiers: [[1000, 154], [5000, 139]] },
  { sellerKey: "mfg3", cat: "Textiles & Apparel", name: "Poly-Cotton Shirting Fabric", sku: "VT-FAB-220", unit: "metre", moq: 300, price: 78, gst: 12, stock: 22000, img: IMG.pallets, desc: "60x40 poly-cotton shirting, 58 inch width, reactive dyed, colour-fast.", tiers: [[2000, 72], [8000, 66]] },
  { sellerKey: "mfg3", cat: "Textiles & Apparel", name: "Corporate Uniform Set", sku: "VT-UNI-310", unit: "set", moq: 50, price: 720, gst: 12, stock: 3400, img: IMG.workers, desc: "Shirt plus trouser uniform set with custom embroidery option, size-set packing.", tiers: [[200, 675], [800, 620]] },
  { sellerKey: "mfg3", cat: "Packaging & Printing", name: "Corrugated Shipper Box 5-Ply", sku: "VT-PKG-500", unit: "pcs", moq: 500, price: 26, gst: 18, stock: 45000, img: IMG.carton, desc: "12x9x6 inch 5-ply corrugated box, 7 kg burst strength, plain or printed.", tiers: [[2500, 24], [10000, 21.5]] },
  { sellerKey: "mfg1", cat: "Electronics & Appliances", name: "Action Camera 4K Kit", sku: "NX-CAM-400", unit: "pcs", moq: 25, price: 5499, gst: 18, stock: 410, img: IMG.camera, desc: "4K/30fps action camera with waterproof housing, mounts and dual batteries.", tiers: [[100, 5199], [300, 4899]] },
  { sellerKey: "mfg1", cat: "Home & Kitchen", name: "Stainless Storage Container Set", sku: "NX-HOM-210", unit: "set", moq: 60, price: 890, gst: 18, stock: 1450, img: IMG.shelves, desc: "7-piece airtight SS container set with gift packaging for retail display.", tiers: [[300, 838], [1000, 780]] },
  { sellerKey: "mfg2", cat: "Beauty & Personal Care", name: "Herbal Handwash 5L Can", sku: "SY-PC-500", unit: "can", moq: 24, price: 640, gst: 18, stock: 980, img: IMG.crew, desc: "Aloe and neem based handwash concentrate, refill can for dispensers.", tiers: [[120, 604], [500, 566]] },
  { sellerKey: "mfg4", cat: "Industrial Tools", name: "Chrome Vanadium Spanner Set", sku: "IC-TLS-012", unit: "set", moq: 40, price: 1450, gst: 18, stock: 600, img: IMG.warehouse, desc: "12-piece combination spanner set, mirror polished Cr-V steel with roll pouch.", tiers: [[200, 1360], [600, 1275]] },
];
