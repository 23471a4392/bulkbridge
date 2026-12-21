import { z } from "zod";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { parsePositiveIntParam } from "@/lib/validators";

export const GET = wrap(async (req) => {
  const me = await requireUser();
  const unreadRows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(sql`${notifications.userId} = ${me.id} AND ${notifications.read} = false`);
  const unread = Number(unreadRows[0]?.n ?? 0);

  if (req.nextUrl.searchParams.get("unreadOnly") === "true") return ok({ unread, items: [] });

  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, me.id))
    .orderBy(desc(notifications.createdAt))
    .limit(60);
  return ok({ unread, items: rows });
});

export const PATCH = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(
    req,
    z.object({ id: z.coerce.number().int().positive().optional(), all: z.boolean().optional() })
  );
  if (body.all) {
    await db.update(notifications).set({ read: true }).where(eq(notifications.userId, me.id));
    return ok({ updated: "all" });
  }
  if (!body.id) throw new ApiError("Notification id is required.", 400);
  await db
    .update(notifications)
    .set({ read: true })
    .where(sql`${notifications.id} = ${body.id} AND ${notifications.userId} = ${me.id}`);
  return ok({ updated: body.id });
});

export const DELETE = wrap(async (req) => {
  const me = await requireUser();
  const rawId = req.nextUrl.searchParams.get("id");
  if (rawId === null) {
    await db.delete(notifications).where(eq(notifications.userId, me.id));
    return ok({ cleared: true });
  }
  const id = parsePositiveIntParam(rawId);
  if (!id) throw new ApiError("Invalid notification id.", 400);
  await db
    .delete(notifications)
    .where(sql`${notifications.id} = ${id} AND ${notifications.userId} = ${me.id}`);
  return ok({ deleted: id });
});
