import { seedDatabase } from "@/lib/seed";
import { ok, requireRole, wrap } from "@/lib/api";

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
  const result = await seedDatabase();
  return ok(result);
});
