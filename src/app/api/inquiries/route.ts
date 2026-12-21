import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { inquiries, products, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { notify } from "@/lib/notify";

const createSchema = z.object({
  productId: z.coerce.number().int().positive(),
  subject: z.string().trim().min(3, "Subject is required").max(140),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
});

const replySchema = z.object({
  id: z.coerce.number().int().positive(),
  reply: z.string().trim().min(3, "Reply cannot be empty").max(2000),
  status: z.enum(["open", "answered", "closed"]).optional(),
});

const INQUIRY_SCOPES = new Set(["sent", "received", "all"]);

export const GET = wrap(async (req) => {
  const me = await requireUser();
  const scope = req.nextUrl.searchParams.get("scope") ?? (me.role === "manufacturer" ? "received" : "sent");
  if (!INQUIRY_SCOPES.has(scope)) {
    throw new ApiError("Invalid inquiry scope.", 400);
  }
  const conditions = [];
  if (me.role === "manufacturer") {
    conditions.push(scope === "sent" ? eq(inquiries.buyerId, me.id) : eq(inquiries.sellerId, me.id));
  } else if (me.role === "admin") {
    if (scope !== "all") conditions.push(eq(inquiries.buyerId, me.id));
  } else {
    conditions.push(eq(inquiries.buyerId, me.id));
  }

  const rows = await db
    .select({ inquiry: inquiries, product: products, buyer: users, seller: users })
    .from(inquiries)
    .leftJoin(products, eq(inquiries.productId, products.id))
    .leftJoin(users, eq(inquiries.buyerId, users.id))
    .where(and(...conditions))
    .orderBy(desc(inquiries.createdAt))
    .limit(200);

  const sellerIds = Array.from(new Set(rows.map((r) => r.inquiry.sellerId)));
  const sellers = sellerIds.length ? await db.select().from(users).where(inArray(users.id, sellerIds)) : [];

  return ok({
    items: rows.map((r) => ({
      ...r.inquiry,
      product: r.product ? { id: r.product.id, name: r.product.name, sku: r.product.sku, imageUrl: r.product.imageUrl } : null,
      buyer: r.buyer ? { id: r.buyer.id, name: r.buyer.name, businessName: r.buyer.businessName, email: r.buyer.email, phone: r.buyer.phone } : null,
      seller: (() => {
        const s = sellers.find((x) => x.id === r.inquiry.sellerId);
        return s ? { id: s.id, name: s.name, businessName: s.businessName } : null;
      })(),
    })),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, createSchema);
  const [product] = await db.select().from(products).where(eq(products.id, body.productId)).limit(1);
  if (!product) throw new ApiError("Product not found.", 404);
  if (product.status !== "approved") throw new ApiError("Inquiries are only available for approved products.", 400);
  if (product.sellerId === me.id) throw new ApiError("You cannot send an inquiry about your own product.", 400);
  const [seller] = await db
    .select({ id: users.id, suspended: users.suspended })
    .from(users)
    .where(eq(users.id, product.sellerId))
    .limit(1);
  if (!seller || seller.suspended) throw new ApiError("This supplier is currently unavailable.", 400);

  const created = await db
    .insert(inquiries)
    .values({
      productId: product.id,
      buyerId: me.id,
      sellerId: product.sellerId,
      subject: body.subject,
      message: body.message,
      status: "open",
    })
    .returning();

  await notify(product.sellerId, {
    type: "inquiry",
    title: `New inquiry on ${product.name}`,
    message: `${me.businessName ?? me.name}: ${body.subject}`,
    link: "/dashboard/inquiries",
  });

  return ok({ inquiry: created[0] }, 201);
});

export const PATCH = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, replySchema);
  const [inquiry] = await db.select().from(inquiries).where(eq(inquiries.id, body.id)).limit(1);
  if (!inquiry) throw new ApiError("Inquiry not found.", 404);
  if (me.role !== "admin" && inquiry.sellerId !== me.id)
    throw new ApiError("Only the supplier can answer this inquiry.", 403);
  if (inquiry.status === "closed")
    throw new ApiError("This inquiry is closed.", 400);

  const updated = await db
    .update(inquiries)
    .set({ reply: body.reply, status: body.status ?? "answered", updatedAt: new Date() })
    .where(eq(inquiries.id, body.id))
    .returning();

  await notify(inquiry.buyerId, {
    type: "inquiry",
    title: "Your inquiry was answered",
    message: body.reply.slice(0, 140),
    link: "/account?tab=inquiries",
  });

  return ok({ inquiry: updated[0] });
});
