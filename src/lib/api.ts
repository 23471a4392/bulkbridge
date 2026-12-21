import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny } from "zod";
import { getCurrentUser, type PublicUser, type Role } from "@/lib/auth";
import {
  paginationMeta,
  parsePagination,
  parseRecordId,
  type PaginationMeta,
  type PaginationParams,
} from "@/lib/api-pagination";

export { paginationMeta, parsePagination, parseRecordId, type PaginationMeta, type PaginationParams };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ success: false, error: message }, { status });
}

export async function getUser(): Promise<PublicUser | null> {
  return getCurrentUser();
}

export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError("Authentication required. Please sign in.", 401);
  return user;
}

export async function requireRole(...roles: Role[]): Promise<PublicUser> {
  const user = await requireUser();
  if (!roles.includes(user.role as Role)) {
    throw new ApiError("You do not have permission to perform this action.", 403);
  }
  return user;
}

export async function readBody<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      return (await req.json()) as T;
    }
    const form = await req.formData();
    const out: Record<string, unknown> = {};
    form.forEach((v, k) => {
      out[k] = v;
    });
    return out as T;
  } catch {
    return {} as T;
  }
}

export async function parseBody<S extends ZodTypeAny>(req: NextRequest, schema: S) {
  const raw = await readBody(req);
  try {
    return schema.parse(raw) as ReturnType<S["parse"]>;
  } catch (e) {
    if (e instanceof ZodError) {
      const first = e.issues[0];
      const field = first?.path?.join(".") ?? "field";
      throw new ApiError(`${field}: ${first?.message ?? "invalid value"}`, 422);
    }
    throw e;
  }
}

type Handler = (
  req: NextRequest,
  ctx: { params: Promise<Record<string, string>> }
) => Promise<Response>;

export function wrap(handler: Handler) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      return await handler(req, ctx);
    } catch (error) {
      if (error instanceof ApiError) return fail(error.message, error.status);
      if (error instanceof ZodError) {
        return fail(error.issues[0]?.message ?? "Validation failed", 422);
      }
      const message = error instanceof Error ? error.message : "Unexpected server error";
      console.error("[api-error]", req.nextUrl?.pathname, message);
      return fail(`Server error: ${message}`, 500);
    }
  };
}

export async function paramId(ctx: { params: Promise<Record<string, string>> }) {
  const p = await ctx.params;
  const id = parseRecordId(p.id);
  if (!id) throw new ApiError("Invalid record id", 400);
  return id;
}
