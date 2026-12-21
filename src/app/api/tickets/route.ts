import { z } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { tickets, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { notify, parseThread } from "@/lib/notify";

const TICKET_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;

const createSchema = z.object({
  subject: z.string().trim().min(5, "Subject must be at least 5 characters").max(140),
  category: z.enum(["order", "payment", "shipping", "billing", "product", "account", "general"]),
  priority: z.enum(["low", "medium", "high"]),
  message: z.string().trim().min(15, "Describe the issue in at least 15 characters").max(3000),
});

const replySchema = z.object({
  id: z.coerce.number().int().positive(),
  text: z.string().trim().min(2, "Message cannot be empty").max(3000),
  status: z.enum(TICKET_STATUSES).optional(),
});

export const GET = wrap(async (req) => {
  const me = await requireUser();
  const scope = req.nextUrl.searchParams.get("scope") ?? "mine";
  if (scope !== "mine" && scope !== "all") {
    throw new ApiError("Invalid ticket scope.", 400);
  }

  const rawStatus = req.nextUrl.searchParams.get("status")?.trim();
  const conditions = [];
  if (me.role !== "admin" || scope === "mine") conditions.push(eq(tickets.userId, me.id));
  if (rawStatus && rawStatus !== "all") {
    if (!TICKET_STATUSES.includes(rawStatus as (typeof TICKET_STATUSES)[number])) {
      throw new ApiError("Invalid ticket status filter.", 400);
    }
    conditions.push(eq(tickets.status, rawStatus as (typeof TICKET_STATUSES)[number]));
  }

  const rows = await db
    .select({ ticket: tickets, owner: users })
    .from(tickets)
    .leftJoin(users, eq(tickets.userId, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(tickets.updatedAt));

  return ok({
    items: rows.map((r) => ({
      ...r.ticket,
      thread: parseThread(r.ticket.thread),
      owner: r.owner
        ? { id: r.owner.id, name: r.owner.name, businessName: r.owner.businessName, email: r.owner.email, role: r.owner.role }
        : null,
    })),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, createSchema);
  const seq = await db.select({ n: sql<number>`coalesce(max(${tickets.id}), 0)::int` }).from(tickets);
  const number = `SUP-${1000 + Number(seq[0]?.n ?? 0) + 1}`;

  const created = await db
    .insert(tickets)
    .values({
      ticketNumber: number,
      userId: me.id,
      subject: body.subject,
      category: body.category,
      priority: body.priority,
      message: body.message,
      status: "open",
      thread: JSON.stringify([
        { from: me.businessName ?? me.name, role: me.role, text: body.message, at: new Date().toISOString() },
      ]),
    })
    .returning();

  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  await Promise.all(
    admins.map((a) =>
      notify(a.id, {
        type: "support",
        title: `New ${body.priority} priority ticket`,
        message: `${number} — ${body.subject}`,
        link: "/admin?tab=complaints",
      })
    )
  );

  return ok({ ticket: { ...created[0], thread: parseThread(created[0].thread) } }, 201);
});

export const PATCH = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, replySchema);
  const rows = await db.select().from(tickets).where(eq(tickets.id, body.id)).limit(1);
  const ticket = rows[0];
  if (!ticket) throw new ApiError("Ticket not found.", 404);
  if (ticket.userId !== me.id && me.role !== "admin")
    throw new ApiError("You cannot update this ticket.", 403);
  if (ticket.status === "closed") throw new ApiError("This ticket is closed.", 400);
  if (
    body.status &&
    body.status !== ticket.status &&
    me.role !== "admin" &&
    body.status !== "closed"
  ) {
    throw new ApiError("Only support admins can change ticket workflow status.", 403);
  }

  const thread = parseThread(ticket.thread);
  thread.push({ from: me.businessName ?? me.name, role: me.role, text: body.text, at: new Date().toISOString() });

  const nextStatus =
    body.status ?? (me.role === "admin" ? (ticket.status === "open" ? "in_progress" : ticket.status) : ticket.status);

  const updated = await db
    .update(tickets)
    .set({ thread: JSON.stringify(thread), status: nextStatus, updatedAt: new Date(), assignedTo: me.role === "admin" ? me.id : ticket.assignedTo })
    .where(eq(tickets.id, ticket.id))
    .returning();

  if (me.role === "admin" && ticket.userId !== me.id) {
    await notify(ticket.userId, {
      type: "support",
      title: `Update on ${ticket.ticketNumber}`,
      message: body.text.slice(0, 140),
      link: "/support",
    });
  }
  if (me.role !== "admin") {
    const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
    await Promise.all(
      admins.map((a) =>
        notify(a.id, {
          type: "support",
          title: `Reply on ${ticket.ticketNumber}`,
          message: body.text.slice(0, 140),
          link: "/admin?tab=complaints",
        })
      )
    );
  }

  return ok({ ticket: { ...updated[0], thread: parseThread(updated[0].thread) } });
});
