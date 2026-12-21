export type ApiEnvelope<T> = { success: boolean; data?: T; error?: string };

export class ApiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

/** Appends defined, non-empty query parameters to an API path. */
export function buildApiUrl(path: string, params?: QueryParams): string {
  if (!params) return path;
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    if (typeof v === "number" && !Number.isFinite(v)) return;
    sp.set(k, String(v));
  });
  const qs = sp.toString();
  if (!qs) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${qs}`;
}

/** Thin typed wrapper around fetch used by every client component. */
export async function api<T = unknown>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    params?: QueryParams;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const url = buildApiUrl(path, options.params);
  const controller = options.timeoutMs && options.timeoutMs > 0 ? new AbortController() : null;
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  if (controller && options.timeoutMs) {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs);
  }

  let res: Response;
  try {
    res = await fetch(url, {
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
      signal: options.signal ?? controller?.signal,
    });
  } catch (error) {
    if (timedOut) {
      throw new ApiClientError("Request timed out.", 408);
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }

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
