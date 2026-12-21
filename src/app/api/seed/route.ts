import { seedDatabase } from "@/lib/seed";
import { ApiError, ok, requireRole, wrap } from "@/lib/api";

/**
 * POST /api/seed  — administrator-only reseeding of the demo dataset.
 * The same routine runs automatically on server boot via src/instrumentation.ts
 * when the database is empty.
 */
export const POST = wrap(async (req) => {
  await requireRole("admin");
  const force = req.nextUrl.searchParams.get("force") === "true";
  const result = await seedDatabase({ force });
  return ok(result);
});

export const GET = wrap(async () => {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PUBLIC_SEED !== "true") {
    await requireRole("admin");
  }
  if (process.env.DISABLE_AUTO_SEED === "true") {
    throw new ApiError("Auto-seeding is disabled in this environment.", 403);
  }
  const result = await seedDatabase();
  return ok(result);
});
