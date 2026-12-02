export type ApiEnvelope<T> = { success: boolean; data?: T; error?: string };

export class ApiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Thin typed wrapper around fetch used by every client component. */
export async function api<T = unknown>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    params?: Record<string, string | number | boolean | undefined | null>;
  } = {}
): Promise<T> {
  let url = path;
  if (options.params) {
    const sp = new URLSearchParams();
    Object.entries(options.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
    });
    const qs = sp.toString();
    if (qs) url += `${url.includes("?") ? "&" : "?"}${qs}`;
  }

  const res = await fetch(url, {
    method: options.method ?? "GET",
    headers:
      options.body instanceof FormData
        ? undefined
        : { "Content-Type": "application/json" },
    body:
      options.body === undefined
        ? undefined
        : options.body instanceof FormData
          ? options.body
          : JSON.stringify(options.body),
    cache: "no-store",
  });

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!res.ok || !payload?.success) {
    throw new ApiClientError(
      payload?.error ?? `Request failed with status ${res.status}`,
      res.status
    );
  }
  return payload.data as T;
}

export async function safeApi<T>(path: string, options?: Parameters<typeof api>[1]): Promise<T | null> {
  try {
    return await api<T>(path, options);
  } catch {
    return null;
  }
}
