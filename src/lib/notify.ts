import { db } from "@/db";
import { notifications, auditLogs } from "@/db/schema";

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
      action: input.action,
      entity: input.entity,
      entityId: input.entityId != null ? String(input.entityId) : null,
      meta: input.meta ? JSON.stringify(input.meta) : null,
    });
  } catch (error) {
    console.error("[audit-failed]", error);
  }
}

export type TimelineEvent = {
  status: string;
  label: string;
  at: string;
  by: string;
  note?: string;
};

export function parseTimeline(raw: string | null): TimelineEvent[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TimelineEvent[]) : [];
  } catch {
    return [];
  }
}

export function pushTimeline(
  raw: string | null,
  event: Omit<TimelineEvent, "at">
): TimelineEvent[] {
  const list = parseTimeline(raw);
  list.push({ ...event, at: new Date().toISOString() });
  return list;
}

export type ThreadMessage = {
  from: string;
  role: string;
  text: string;
  at: string;
  quote?: number | null;
};

export function parseThread(raw: string | null): ThreadMessage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ThreadMessage[]) : [];
  } catch {
    return [];
  }
}
