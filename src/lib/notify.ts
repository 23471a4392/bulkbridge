import { db } from "@/db";
import { notifications, auditLogs } from "@/db/schema";
import { serializeAuditMeta } from "@/lib/audit";
export {
  parseThread,
  parseTimeline,
  pushTimeline,
  type ThreadMessage,
  type TimelineEvent,
} from "@/lib/json-arrays";

export async function notify(
  userId: number,
  input: { type?: string; title: string; message: string; link?: string }
) {
  try {
    await db.insert(notifications).values({
      userId,
      type: input.type ?? "info",
      title: input.title,
      message: input.message,
      link: input.link ?? null,
    });
  } catch (error) {
    console.error("[notify-failed]", error);
  }
}

export async function notifyMany(
  userIds: number[],
  input: { type?: string; title: string; message: string; link?: string }
) {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  if (!unique.length) return;
  await Promise.all(unique.map((id) => notify(id, input)));
}

export async function logAudit(input: {
  actorId?: number | null;
  action: string;
  entity: string;
  entityId?: string | number | null;
  meta?: unknown;
}) {
  try {
    await db.insert(auditLogs).values({
      actorId: input.actorId ?? null,
      action: input.action.trim(),
      entity: input.entity.trim(),
      entityId: input.entityId != null ? String(input.entityId) : null,
      meta: serializeAuditMeta(input.meta),
    });
  } catch (error) {
    console.error("[audit-failed]", error);
  }
}
