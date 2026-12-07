export type TimelineEvent = {
  status: string;
  label: string;
  at: string;
  by: string;
  note?: string;
};

export type ThreadMessage = {
  from: string;
  role: string;
  text: string;
  at: string;
  quote?: number | null;
};

function parseJsonObjectArray<T>(
  raw: string | null | undefined,
  guard: (item: Record<string, unknown>) => boolean
): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is T =>
        typeof item === "object" &&
        item !== null &&
        !Array.isArray(item) &&
        guard(item as Record<string, unknown>)
    );
  } catch {
    return [];
  }
}

export function parseTimeline(raw: string | null): TimelineEvent[] {
  return parseJsonObjectArray<TimelineEvent>(
    raw,
    (item) => typeof item.status === "string" && typeof item.label === "string"
  );
}

export function pushTimeline(
  raw: string | null,
  event: Omit<TimelineEvent, "at">
): TimelineEvent[] {
  const list = parseTimeline(raw);
  list.push({ ...event, at: new Date().toISOString() });
  return list;
}

export function parseThread(raw: string | null): ThreadMessage[] {
  return parseJsonObjectArray<ThreadMessage>(
    raw,
    (item) => typeof item.from === "string" && typeof item.text === "string"
  );
}
