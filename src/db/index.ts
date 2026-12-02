import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";

const usePglite = process.env.USE_PGLITE === "true";
const databaseUrl = process.env.DATABASE_URL;

if (!usePglite && !databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPglite?: PGlite;
};

export const pool = usePglite
  ? null
  : (globalForDb.__arenaNextJsPostgresqlPool ??
      new Pool({
        connectionString: databaseUrl,
      }));

export const pgliteClient = usePglite
  ? (globalForDb.__arenaNextJsPglite ?? new PGlite("./.pgdata"))
  : null;

if (process.env.NODE_ENV !== "production") {
  if (pool) globalForDb.__arenaNextJsPostgresqlPool = pool;
  if (pgliteClient) globalForDb.__arenaNextJsPglite = pgliteClient;
}

export const db = usePglite
  ? drizzlePglite(pgliteClient!)
  : drizzlePg(pool!);
