import { migrate } from "drizzle-orm/pglite/migrator";
import { db } from "@/db";
import { seedDatabase } from "@/lib/seed";

/**
 * Runs once when the Node.js server boots (not in the edge runtime).
 * Guarantees the demo catalogue + accounts exist after a fresh install,
 * after `drizzle-kit push`, and after every application restart.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.USE_PGLITE === "true") {
    try {
      await migrate(db as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" });
    } catch (error) {
      console.warn(
        "[bulkbridge] pglite migration failed:",
        error instanceof Error ? error.message : error
      );
    }
  }
  if (process.env.DISABLE_AUTO_SEED === "true") return;
  try {
    const result = await seedDatabase();
    if (result.seeded) {
      console.log("[bulkbridge] seeded:", result.message);
    } else {
      console.log("[bulkbridge]", result.message);
    }
  } catch (error) {
    console.warn(
      "[bulkbridge] auto-seed skipped (database not reachable yet):",
      error instanceof Error ? error.message : error
    );
  }
}
