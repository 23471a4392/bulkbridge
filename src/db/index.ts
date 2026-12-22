import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import {
  isPgliteBuildSkip,
  isPgliteEnabled,
  resolvePgliteDataDir,
} from "@/lib/db-config";

const skipDbForBuild = isPgliteBuildSkip();
const usePglite = isPgliteEnabled();
const databaseUrl = process.env.DATABASE_URL;

if (!skipDbForBuild && !usePglite && !databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPglite?: PGlite;
};

export const pool =
  skipDbForBuild || usePglite
    ? null
    : (globalForDb.__arenaNextJsPostgresqlPool ??
        new Pool({
          connectionString: databaseUrl,
        }));

export const pgliteClient =
  !skipDbForBuild && usePglite
    ? (globalForDb.__arenaNextJsPglite ?? new PGlite(resolvePgliteDataDir()))
    : null;

if (!skipDbForBuild && process.env.NODE_ENV !== "production") {
  if (pool) globalForDb.__arenaNextJsPostgresqlPool = pool;
  if (pgliteClient) globalForDb.__arenaNextJsPglite = pgliteClient;
}

function createBuildTimeDbStub(): ReturnType<typeof drizzlePg> {
  return new Proxy({} as ReturnType<typeof drizzlePg>, {
    get(_target, prop) {
      if (prop === "then") return undefined;
      throw new Error("Database client cannot be queried during Next.js build phase.");
    },
  });
}

export const db = skipDbForBuild
  ? createBuildTimeDbStub()
  : usePglite
    ? drizzlePglite(pgliteClient!)
    : drizzlePg(pool!);

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    globalForDb.__arenaNextJsPostgresqlPool = undefined;
  }
  if (pgliteClient) {
    await pgliteClient.close();
    globalForDb.__arenaNextJsPglite = undefined;
  }
}
