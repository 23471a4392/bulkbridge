import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  try {
    await db.execute(sql`select 1`);
    return Response.json({
      ok: true,
      db: "connected",
      engine: process.env.USE_PGLITE === "true" ? "pglite" : "postgresql",
      latencyMs: Date.now() - startedAt,
    });
  } catch {
    return Response.json(
      {
        ok: false,
        db: "unreachable",
        latencyMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  }
}
